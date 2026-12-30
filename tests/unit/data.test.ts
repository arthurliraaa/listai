import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import { merge, acknowledge } from '../../src/domain/sync';
import { toRow, fromRow } from '../../src/domain/rows';
import { createItem, updateItem } from '../../src/domain/items';
import { createStore } from '../../src/data/store';
import { createSync } from '../../src/data/sync';
import { createSession } from '../../src/data/session';
import { newId } from '../../src/data/id';
import { RemoteError, type Household, type Remote, type User } from '../../src/data/remote';
import { createMarket } from '../../src/domain/market';
import { notePrice } from '../../src/domain/shopping';
import { mergeIntoHouse } from '../../src/domain/household';
import { createRecipe } from '../../src/domain/recipes';
import {
  COLLECTIONS,
  type CollectionName,
  type Collections,
  type Item,
  type Plan,
  type PlanEntry,
  type Stamped,
} from '../../src/domain/types';

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  };
}
const at = (seconds: number) => new Date(Date.UTC(2026, 10, 28, 12, 0, seconds)).toISOString();
const rec = (id: string, seconds: number, name = id) => ({
  id,
  name,
  changedAt: at(seconds),
  deletedAt: null,
});
const item = (id: string, name = id): Item => createItem({ name }, { id, now: Date.parse(at(0)) });
const planEntry = (id: string, planId: string, fields: Partial<PlanEntry>): PlanEntry => ({
  id,
  planId,
  kind: 'item',
  recipeId: null,
  times: null,
  name: null,
  quantity: null,
  unit: null,
  deletedAt: null,
  changedAt: at(0),
  ...fields,
});
const offlineError = () => new RemoteError('sem rede', true);

/** Servidor falso com a mesma regra do banco: versão antiga não sobrescreve. */
function fakeServer() {
  const data = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map<string, Stamped>()])) as Record<
    CollectionName,
    Map<string, Stamped>
  >;
  const flags = { offline: false, refuse: new Set<string>() };
  const fail = () => {
    if (flags.offline) throw offlineError();
  };
  return {
    data,
    flags,
    async push<C extends CollectionName>(c: C, records: Collections[C][]) {
      fail();
      if (records.some((r) => flags.refuse.has(r.id))) throw new Error('recusado');
      for (const r of records) {
        const old = data[c].get(r.id);
        if (!old || r.changedAt >= old.changedAt) data[c].set(r.id, structuredClone(r));
      }
    },
    async pull<C extends CollectionName>(c: C) {
      fail();
      return [...data[c].values()].map((r) => structuredClone(r)) as Collections[C][];
    },
  };
}

test('junção: vale a mudança mais recente', () => {
  const local = { a: rec('a', 5, 'local'), b: rec('b', 1, 'local'), c: rec('c', 1) };
  const out = merge(local, { a: true, b: true }, [
    rec('a', 3, 'servidor'),
    rec('b', 9, 'servidor'),
    rec('d', 1),
  ]);
  assert.equal(out.records.a?.name, 'local');
  assert.equal(out.records.b?.name, 'servidor');
  assert.deepEqual(Object.keys(out.records).sort(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(out.pending, { a: true });
  assert.equal(local.b.name, 'local', 'não altera o original');
});

test('o que mudou durante o envio continua na fila', () => {
  assert.deepEqual(
    acknowledge({ a: rec('a', 2), b: rec('b', 1) }, { a: true, b: true }, [rec('a', 1), rec('b', 1)]),
    { a: true },
  );
});

test('linhas do banco vão e voltam', () => {
  const original = createItem(
    { name: 'Arroz', quantity: '1,5', unit: 'kg', expiresOn: '2027-01-01' },
    { id: 'x' },
  );
  const row = toRow('items', original, 'casa');
  assert.equal(row.household_id, 'casa');
  assert.equal(row.expires_on, '2027-01-01');
  const back = fromRow('items', {
    ...row,
    quantity: '1.500',
    changed_at: String(row.changed_at).replace('Z', '+00:00'),
    updated_by: 'u',
  });
  assert.deepEqual(back, original);
});

test('o aparelho guarda os dados e a fila entre aberturas', () => {
  const storage = memory();
  createStore({ storage, key: 'k' }).save({ items: [item('1')] });
  const again = createStore({ storage, key: 'k' });
  assert.equal(again.get('items', '1')?.name, '1');
  assert.equal(again.pendingCount(), 1);
});

test('dado corrompido é preservado em uma cópia', () => {
  const storage = memory();
  storage.setItem('k', '{quebrado');
  assert.deepEqual(createStore({ storage, key: 'k' }).all('items'), []);
  assert.equal(storage.getItem('k.corrompido'), '{quebrado');
});

test('sem espaço no aparelho, nada muda na memória', () => {
  const storage = {
    ...memory(),
    setItem() {
      throw new Error('cheio');
    },
  };
  const store = createStore({ storage, key: 'k' });
  assert.throws(() => store.save({ items: [item('1')] }), /cheio/);
  assert.equal(store.get('items', '1'), null);
});

test('sincroniza dois aparelhos e resolve o conflito', async () => {
  const server = fakeServer();
  const [a, b] = [createStore({ storage: memory(), key: 'a' }), createStore({ storage: memory(), key: 'b' })];
  const syncA = createSync({ store: a, remote: server, householdId: 'c' });
  const syncB = createSync({ store: b, remote: server, householdId: 'c' });
  a.save({ items: [item('1', 'Arroz')] });
  assert.equal(await syncA.run(), 'ok');
  await syncB.run();
  assert.equal(b.get('items', '1')?.name, 'Arroz');

  // Os dois mudam sem internet; quem mudou por último vence nos dois.
  server.flags.offline = true;
  a.save({ items: [updateItem(a.get('items', '1')!, { name: 'Arroz da A' }, Date.parse(at(10)))] });
  b.save({ items: [updateItem(b.get('items', '1')!, { name: 'Arroz da B' }, Date.parse(at(20)))] });
  assert.equal(await syncA.run(), 'offline');
  assert.equal(a.pendingCount(), 1);
  server.flags.offline = false;
  await syncB.run();
  await syncA.run();
  assert.equal(a.get('items', '1')?.name, 'Arroz da B');
  assert.equal(b.get('items', '1')?.name, 'Arroz da B');
  assert.equal(a.pendingCount(), 0);
});

test('um registro recusado não trava os outros', async () => {
  const server = fakeServer();
  const store = createStore({ storage: memory(), key: 'a' });
  server.flags.refuse.add('ruim');
  store.save({ items: [item('ruim'), item('bom')] });
  assert.equal(await createSync({ store, remote: server, householdId: 'c' }).run(), 'partial');
  assert.ok(server.data.items.has('bom'));
  assert.deepEqual(
    store.pending('items').map((i) => i.id),
    ['ruim'],
  );
});

function fakeAccount(server: ReturnType<typeof fakeServer>) {
  const state: { user: User | null; household: Household | null } = {
    user: { id: 'u', email: 'a@x' },
    household: null,
  };
  const remote: Remote = {
    push: server.push,
    pull: server.pull,
    watch: () => () => {},
    user: async () => state.user,
    household: async () => state.household,
    createHousehold: async (name) => {
      state.household = { id: 'casa', name, members: [] };
    },
    joinHousehold: async () => {},
    createInvite: async () => 'ABC',
    removeMember: async () => {},
    setMemberPermission: async () => {},
    leaveHousehold: async () => {
      state.household = null;
    },
    signUp: async () => ({ needsConfirmation: false }),
    signIn: async () => {},
    requestPasswordReset: async () => {},
    updatePassword: async () => {},
    googleEnabled: async () => false,
    signInWithGoogle: async () => {},
    resendConfirmation: async () => {},
    logUsage: async () => {},
    isAdmin: async () => false,
    adminMetrics: async () => {
      throw new Error('sem permissão');
    },
    deleteAccount: async () => {},
    signOut: async () => {
      state.user = null;
      state.household = null;
    },
  };
  return Object.assign(server, { state, remote });
}

test('leva o que está no aparelho para a casa sem repetir', async () => {
  const storage = memory();
  const server = fakeAccount(fakeServer());
  server.data.items.set('s1', item('s1', 'Arroz'));
  server.data.markets.set('m1', createMarket({ name: 'Mercado A' }, { id: 'm1', now: Date.parse(at(0)) }));
  let n = 0;
  const newId = () => 'novo' + ++n;
  const session = createSession({ storage, remote: server.remote, newId });
  const market = createMarket({ name: 'mercado a' }, { id: 'local-m' });
  session.store.save({ items: [item('l1', 'arroz'), item('l2', 'Café')], markets: [market] });
  session.store.save(
    notePrice(
      {
        itemName: 'arroz',
        product: { brand: 'Tio', size: '1', sizeUnit: 'kg' },
        marketId: 'local-m',
        cents: 599,
        per: 'un',
        quantity: 1,
        happenedOn: '2026-11-20',
      },
      { items: session.store.all('items'), products: [] },
      { newId },
    ),
  );
  assert.deepEqual(session.localSummary(), { items: 2, prices: 1, recipes: 0, plans: 0 });
  await session.createHousehold('Casa', 'Ana');
  assert.deepEqual(await session.importLocal(), { items: 1, prices: 1, recipes: 0, plans: 0 });
  assert.deepEqual(
    session.store
      .all('items')
      .map((i) => i.name)
      .sort(),
    ['Arroz', 'Café'],
  );
  // O mercado e o item repetidos são aproveitados: o preço aponta para os que a casa já tinha.
  assert.equal(session.store.all('markets').length, 1);
  const [price] = session.store.all('prices');
  assert.equal(price?.marketId, 'm1');
  assert.equal(price?.itemId, 's1');
  assert.equal(price?.productId, session.store.all('products')[0]?.id);
  assert.deepEqual(session.localSummary(), { items: 0, prices: 0, recipes: 0, plans: 0 });
  await session.syncNow();
  assert.equal(server.data.prices.size, 1);
});

test('dados salvos antes dos preços continuam abrindo e sincronizando', () => {
  const storage = memory();
  storage.setItem(
    'k',
    JSON.stringify({ items: { 1: item('1') }, events: {}, pending: { items: { 1: true }, events: {} } }),
  );
  const store = createStore({ storage, key: 'k' });
  assert.deepEqual(store.all('prices'), []);
  assert.equal(store.pendingCount(), 1);
  store.save({ markets: [createMarket({ name: 'Feira livre' }, { id: 'm' })] });
  assert.equal(store.pendingCount(), 2);
});

test('cadastro entra sozinho quando o projeto deixa entrar sem confirmar o e-mail', async () => {
  const server = fakeAccount(fakeServer());
  server.state.user = null;
  let entries = 0;
  server.remote.signUp = async () => ({ needsConfirmation: true });
  server.remote.signIn = async (email) => {
    entries++;
    server.state.user = { id: 'u', email };
  };
  const session = createSession({ storage: memory(), remote: server.remote, newId: () => 'x' });
  assert.deepEqual(await session.signUp('a@x', 'Senha#1234'), { needsConfirmation: false });
  assert.equal(entries, 1);
  assert.equal(session.user?.email, 'a@x');
});

test('cadastro avisa quando o projeto exige confirmar o e-mail', async () => {
  const server = fakeAccount(fakeServer());
  server.state.user = null;
  server.remote.signUp = async () => ({ needsConfirmation: true });
  server.remote.signIn = async () => {
    throw new RemoteError('Confirme seu e-mail', false);
  };
  const session = createSession({ storage: memory(), remote: server.remote, newId: () => 'x' });
  assert.deepEqual(await session.signUp('a@x', 'Senha#1234'), { needsConfirmation: true });
  assert.equal(session.user, null);
});

test('sem internet abre a casa salva; sair da conta apaga os dados dela do aparelho', async () => {
  const storage = memory();
  const server = fakeAccount(fakeServer());
  const first = createSession({ storage, remote: server.remote, newId: () => 'x' });
  await first.createHousehold('Casa', 'Ana');
  first.store.save({ items: [item('1')] });
  await first.syncNow();

  server.flags.offline = true;
  server.remote.user = async () => {
    throw offlineError();
  };
  const offline = createSession({ storage, remote: server.remote, newId: () => 'x' });
  await assert.rejects(offline.refresh(), /sem rede/);
  assert.equal(offline.household?.id, 'casa');
  assert.equal(offline.store.all('items').length, 1);

  await offline.signOut();
  assert.equal(storage.getItem('feira.casa.casa'), null);
  assert.equal(storage.getItem('feira.sessao'), null);
});

test('conferir a sessão sem novidade não avisa mudança de conta', async () => {
  const server = fakeAccount(fakeServer());
  const session = createSession({ storage: memory(), remote: server.remote, newId: () => 'x' });
  await session.createHousehold('Casa', 'Ana');
  await session.syncNow();
  const before = session.household;
  await session.refresh();
  assert.deepEqual(session.household, before);
});

test('item salvo antes do alerta de validade recebe o padrão', () => {
  const storage = memory();
  const old: Partial<Item> = item('1');
  delete old.alertDays;
  delete old.listNote;
  storage.setItem('k', JSON.stringify({ items: { 1: old }, events: {}, pending: {} }));
  const loaded = createStore({ storage, key: 'k' }).get('items', '1')!;
  assert.equal(loaded.alertDays, 7);
  // O item antigo continua podendo ser alterado.
  assert.equal(updateItem(loaded, { status: 'falta' }).listNote, null);
});

test('identificadores válidos, com ou sem randomUUID', () => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  assert.match(newId(), uuid);
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
  const made = new Set(Array.from({ length: 200 }, newId));
  vi.unstubAllGlobals();
  assert.equal(made.size, 200);
  for (const id of made) assert.match(id, uuid);
});

test('feiras planejadas vão e voltam do banco', () => {
  const plan: Plan = {
    id: 'p',
    name: 'Feira da semana',
    plannedOn: '2027-01-02',
    limitCents: 15000,
    doneOn: null,
    purchaseId: null,
    forecastCents: null,
    deletedAt: null,
    changedAt: at(0),
  };
  assert.deepEqual(fromRow('plans', { ...toRow('plans', plan, 'casa'), updated_by: 'u' }), plan);

  const entry = planEntry('e', 'p', { kind: 'recipe', recipeId: 'r', times: 0.5 });
  const row = toRow('planEntries', entry, 'casa');
  assert.equal(row.plan_id, 'p');
  assert.deepEqual(fromRow('planEntries', { ...row, times: '0.50' }), entry);
  // Medida desconhecida, gravada por outra versão, não chega ao app.
  const loose = planEntry('a', 'p', { kind: 'item', name: 'Farinha', quantity: 2, unit: 'g' });
  const odd = { ...toRow('planEntries', loose, 'casa'), quantity: '2.000', unit: 'saco' };
  assert.equal(fromRow('planEntries', odd).unit, 'un');
  assert.equal(fromRow('planEntries', odd).quantity, 2);
});

test('levar para a casa mantém a feira ligada às receitas, inclusive as que a casa já tinha', () => {
  const recipe = (id: string, name: string) =>
    createRecipe({ name, ingredients: [{ name: 'Ovo', quantity: 2, unit: 'un' }] }, { id });
  const plan = (id: string, deletedAt: string | null = null): Plan => ({
    id,
    name: 'Feira',
    plannedOn: null,
    limitCents: null,
    doneOn: null,
    purchaseId: null,
    forecastCents: null,
    deletedAt,
    changedAt: at(0),
  });
  const none = { items: [], events: [], markets: [], products: [], prices: [], meals: [], budgets: [] };
  let n = 0;
  const added = mergeIntoHouse(
    {
      ...none,
      recipes: [recipe('local-pao', 'Pão'), recipe('local-bolo', 'Bolo')],
      plans: [plan('local-feira'), plan('excluida', at(1))],
      planEntries: [
        planEntry('1', 'local-feira', { kind: 'recipe', recipeId: 'local-pao', times: 1 }),
        planEntry('2', 'local-feira', { kind: 'recipe', recipeId: 'local-bolo', times: 2 }),
        planEntry('3', 'local-feira', { kind: 'item', name: 'Café' }),
        planEntry('4', 'excluida', { kind: 'item', name: 'Sal' }),
      ],
    },
    { ...none, recipes: [recipe('casa-pao', 'pão')], plans: [], planEntries: [] },
    () => 'novo' + ++n,
  );
  const [bolo] = added.recipes;
  const [feira] = added.plans;
  assert.equal(added.recipes.length, 1);
  assert.equal(added.plans.length, 1);
  assert.notEqual(feira!.id, 'local-feira');
  assert.deepEqual(
    added.planEntries.map((e) => [e.planId, e.recipeId ?? e.name]),
    [
      [feira!.id, 'casa-pao'],
      [feira!.id, bolo!.id],
      [feira!.id, 'Café'],
    ],
  );
});

test('só se sabe se há alguém logado depois da primeira conferência', async () => {
  const server = fakeAccount(fakeServer());
  server.state.user = null;
  const visitor = createSession({ storage: memory(), remote: server.remote, newId: () => 'x' });
  assert.equal(visitor.ready, false);
  let calls = 0;
  visitor.subscribe(() => calls++);
  await visitor.refresh();
  assert.equal(visitor.ready, true);
  assert.equal(calls, 1, 'as telas são avisadas mesmo sem ninguém logado');

  server.remote.user = async () => {
    throw offlineError();
  };
  const offline = createSession({ storage: memory(), remote: server.remote, newId: () => 'x' });
  await assert.rejects(offline.refresh(), /sem rede/);
  assert.equal(offline.ready, true, 'sem internet também sai da tela de abertura');

  assert.equal(createSession({ storage: memory(), remote: null, newId: () => 'x' }).ready, true);
});

test('quem já entrou abre direto, sem esperar o servidor', async () => {
  const storage = memory();
  const server = fakeAccount(fakeServer());
  await createSession({ storage, remote: server.remote, newId: () => 'x' }).createHousehold('Casa', 'Ana');
  assert.equal(createSession({ storage, remote: server.remote, newId: () => 'x' }).ready, true);
});

test('excluir a conta limpa o aparelho; se o servidor recusar, nada é apagado', async () => {
  const storage = memory();
  const server = fakeAccount(fakeServer());
  const session = createSession({ storage, remote: server.remote, newId: () => 'x' });
  await session.createHousehold('Casa', 'Ana');
  session.store.save({ items: [item('1')] });
  session.track('lista');
  assert.ok(storage.getItem('feira.uso'));

  server.remote.deleteAccount = async () => {
    throw offlineError();
  };
  await assert.rejects(session.deleteAccount(), /sem rede/);
  assert.equal(session.store.all('items').length, 1);

  server.remote.deleteAccount = async () => {};
  server.remote.signOut = async () => {
    throw new Error('usuário não existe');
  };
  await session.deleteAccount();
  assert.equal(session.user, null);
  for (const key of ['feira.casa.casa', 'feira.sessao', 'feira.uso'])
    assert.equal(storage.getItem(key), null);
});

test('a cópia dos dados traz o que existe e deixa de fora o que foi excluído', () => {
  const session = createSession({ storage: memory(), remote: null, newId: () => 'x' });
  session.store.save({ items: [item('1'), { ...item('2'), deletedAt: at(9) }] });
  const data = session.exportData() as unknown as { items: Item[]; recipes: unknown[] };
  assert.deepEqual(
    data.items.map((i) => i.id),
    ['1'],
  );
  assert.deepEqual(data.recipes, []);
});

test('sem conta não se conta uso nem se administra', async () => {
  const storage = memory();
  const server = fakeAccount(fakeServer());
  server.state.user = null;
  server.remote.isAdmin = async () => true;
  const session = createSession({ storage, remote: server.remote, newId: () => 'x' });
  session.track('lista');
  assert.equal(storage.getItem('feira.uso'), null);
  assert.equal(await session.isAdmin(), false);
});

test('campos e listas novos vão ao banco e voltam iguais; dados antigos ganham o padrão', () => {
  const meal = { id: 'm', day: '2026-12-29', recipeId: 'r', changedAt: at(1), deletedAt: null };
  assert.deepEqual(fromRow('meals', toRow('meals', meal, 'casa')), meal);
  const budget = { id: 'b', limitCents: 80000, changedAt: at(1), deletedAt: null };
  assert.deepEqual(fromRow('budgets', toRow('budgets', budget, 'casa')), budget);
  const market = { id: 'm', name: 'A', kind: 'loja', changed_at: at(1), deleted_at: null };
  assert.deepEqual(fromRow('markets', { ...market, sector_order: ['pet', 'x'] }).sectorOrder, ['pet']);
  assert.equal(fromRow('markets', market).sectorOrder, null);

  const storage = memory();
  const old = {
    items: { a: { id: 'a', name: 'Leite' } },
    events: { e: { id: 'e' } },
    markets: { m: { id: 'm' } },
  };
  storage.setItem('k', JSON.stringify(old));
  const store = createStore({ storage, key: 'k' });
  assert.equal(store.get('items', 'a')!.minQuantity, null);
  assert.equal(store.get('events', 'e')!.cents, null);
  assert.equal(store.get('markets', 'm')!.sectorOrder, null);
  assert.deepEqual(store.all('meals'), []);
});
