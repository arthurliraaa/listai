// Lista digitada de uma vez, validade ao finalizar, reposição, desperdício, vencendo e uso das ferramentas.
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createUsage } from '../../src/data/usage';
import { addDays } from '../../src/domain/dates';
import { createEvent, undoEvent, wasteReport } from '../../src/domain/events';
import {
  createItem,
  setChecked,
  setStatus,
  toggleOnList,
  updateItem,
  type ItemInput,
} from '../../src/domain/items';
import { addEntries, parseList } from '../../src/domain/listInput';
import { createPrice } from '../../src/domain/market';
import { restock } from '../../src/domain/restock';
import { listText } from '../../src/domain/share';
import { finishShopping, withoutExpiry } from '../../src/domain/shopping';
import type { Item, Price } from '../../src/domain/types';
import { EVENTS, screenEvent } from '../../src/domain/usage';

const T0 = Date.UTC(2026, 11, 1);
const TODAY = '2026-12-28';
let count = 0;
const newId = () => `m${++count}`;
const item = (input: ItemInput) => createItem(input, { id: newId(), now: T0 });
const bought = (it: Item, happenedOn: string, extra: Partial<Price> = {}) =>
  createPrice(
    {
      itemId: it.id,
      itemName: it.name,
      productId: null,
      marketId: 'mercado',
      cents: 1000,
      per: 'un',
      quantity: 1,
      kind: 'bought',
      happenedOn,
      expiresOn: null,
      purchaseId: `compra-${happenedOn}`,
      ...extra,
    },
    { id: newId(), now: T0 },
  );
const short = (text: string) => parseList(text).map((e) => (e.note ? `${e.name} [${e.note}]` : e.name));

test('lista digitada: separa itens e entende a quantidade', () => {
  assert.deepEqual(short('2 kg de arroz, leite, pão'), ['Arroz [2 kg]', 'Leite', 'Pão']);
  assert.deepEqual(short('1,5 kg de carne; 3 leites'), ['Carne [1,5 kg]', 'Leites [3 un]']);
  assert.deepEqual(short('arroz 5kg, coca 2 L, 2x sabão'), ['Arroz [5 kg]', 'Coca [2 L]', 'Sabão [2 un]']);
  assert.deepEqual(short('Arroz tipo 1'), ['Arroz tipo 1'], 'número solto no fim faz parte do nome');
  assert.deepEqual(short('sal e pimenta'), ['Sal e pimenta'], '"e" não separa');
  assert.deepEqual(short(' ,  ; '), []);
  assert.deepEqual(short('leite, Leite, LEITE'), ['Leite'], 'não repete');
});

test('lista colada do WhatsApp ou do próprio Listaí', () => {
  assert.deepEqual(
    short(
      '[28/12, 10:30] Maria: arroz\n- 2 pacotes de café\n• feijão\n[ ] ovos\n1. leite\n\nMercado:\n✅ pão',
    ),
    ['Arroz', 'Café [2 pacotes]', 'Feijão', 'Ovos', 'Leite', 'Pão'],
  );
  const list = [
    updateItem(item({ name: 'Farinha', status: 'falta' }), { listNote: '2 kg' }),
    item({ name: 'Banana', status: 'falta' }),
  ];
  assert.deepEqual(short(listText(list)), ['Banana', 'Farinha [2 kg]'], 'volta igual, sem títulos de setor');
});

test('entrar na lista: cria, reaproveita e avisa o que já estava', () => {
  const inHouse = item({ name: 'Arroz' });
  const listed = item({ name: 'Leite', status: 'falta' });
  const result = addEntries([inHouse, listed], parseList('2 kg de arroz, leite, banana'), {
    newId,
    now: T0 + 1000,
  });
  assert.deepEqual(
    result.items.map((i) => [i.name, i.status, i.onList, i.listNote]),
    [
      ['Arroz', 'tem', true, '2 kg'],
      ['Banana', 'falta', false, null],
    ],
  );
  assert.equal(result.items[0]!.id, inHouse.id);
  assert.equal(result.items[1]!.sector, 'hortifruti');
  assert.deepEqual(result.already, ['Leite']);
  const again = addEntries([listed], parseList('3 L de leite'), { newId, now: T0 + 1000 });
  assert.equal(again.items[0]!.listNote, '3 L', 'a quantidade nova atualiza quem já estava');
});

test('validade ao finalizar: pergunta só dos perecíveis sem data', () => {
  const banana = setChecked(item({ name: 'Banana', status: 'falta', sector: 'hortifruti' }), true, T0);
  const rice = setChecked(item({ name: 'Arroz', status: 'falta' }), true, T0);
  const frozen = setChecked(
    item({ name: 'Carne', status: 'falta', sector: 'acougue', location: 'freezer' }),
    true,
    T0,
  );
  const milk = setChecked(item({ name: 'Leite', status: 'falta', sector: 'frios' }), true, T0);
  const waiting = item({ name: 'Queijo', status: 'falta', sector: 'frios' });
  const prices = [bought(milk, TODAY, { kind: 'cart', purchaseId: null, expiresOn: '2027-01-10' })];
  const items = [banana, rice, frozen, milk, waiting];
  assert.deepEqual(
    withoutExpiry(items, prices).map((i) => i.name),
    ['Banana'],
  );

  const options = { purchaseId: 'p', today: TODAY, now: T0 + 1000 };
  const done = finishShopping(items, prices, { ...options, expires: new Map([[banana.id, '2026-12-31']]) });
  const by = Object.fromEntries(done.items.map((i) => [i.name, i.expiresOn]));
  assert.deepEqual(by, { Banana: '2026-12-31', Arroz: null, Carne: null, Leite: '2027-01-10' });
});

test('validade ao finalizar: com sobra em casa vale a mais próxima', () => {
  const old = updateItem(
    item({ name: 'Iogurte', expiresOn: '2026-12-30' }),
    { onList: true, checked: true },
    T0,
  );
  const done = finishShopping([old], [], {
    purchaseId: 'p',
    today: TODAY,
    now: T0 + 1000,
    keep: new Set([old.id]),
    expires: new Map([[old.id, '2027-01-08']]),
  });
  assert.equal(done.items[0]!.expiresOn, '2026-12-30');
});

test('somar dias atravessa mês e ano', () => {
  assert.equal(addDays('2026-12-28', 7), '2027-01-04');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('reposição: sugere pelo intervalo entre as compras', () => {
  const coffee = item({ name: 'Café' });
  const every20 = ['2026-10-30', '2026-11-19', '2026-12-09'].map((d) => bought(coffee, d));
  assert.deepEqual(
    restock([coffee], every20, '2026-12-28').map((r) => [r.item.name, r.every]),
    [['Café', 20]],
  );
  assert.deepEqual(restock([coffee], every20, '2026-12-20'), [], 'ainda é cedo');
  assert.deepEqual(restock([coffee], every20, '2027-03-30'), [], 'hábito antigo não vira aviso');
  assert.deepEqual(restock([coffee], every20.slice(1), '2026-12-29'), [], 'duas compras é pouco');
  assert.deepEqual(restock([toggleOnList(coffee, true)], every20, '2026-12-28'), [], 'já está na lista');
  assert.deepEqual(restock([setStatus(coffee, 'falta')], every20, '2026-12-28'), []);
  const sameDay = ['2026-12-09', '2026-12-09', '2026-12-09'].map((d) => bought(coffee, d));
  assert.deepEqual(restock([coffee], sameDay, '2026-12-28'), [], 'três marcas no mesmo dia são uma compra');
});

test('desperdício: por mês e os que mais estragam', () => {
  const banana = item({ name: 'Banana' });
  const milk = item({ name: 'Leite' });
  const event = (it: Item, kind: 'used' | 'wasted', today: string) =>
    createEvent(it, kind, { id: newId(), today, now: T0 });
  const events = [
    event(banana, 'wasted', '2026-12-02'),
    event(banana, 'wasted', '2026-11-20'),
    event(milk, 'wasted', '2026-12-10'),
    event(milk, 'used', '2026-12-11'),
    undoEvent(event(milk, 'wasted', '2026-12-12')),
    event(milk, 'wasted', '2026-01-12'),
  ];
  const report = wasteReport(events, TODAY);
  assert.equal(report.months.length, 6);
  assert.deepEqual(report.months.at(-1), { month: '2026-12', wasted: 2, used: 1, cents: 0, unpriced: 2 });
  assert.deepEqual(report.top, [
    { name: 'Banana', times: 2 },
    { name: 'Leite', times: 1 },
  ]);
  assert.deepEqual(
    report.recent.map((e) => e.happenedOn),
    ['2026-12-10', '2026-12-02', '2026-11-20'],
  );
});

test('uso: cada tela conta para a ferramenta certa', () => {
  assert.equal(screenEvent('/'), 'inicio');
  assert.equal(screenEvent('/lista'), 'lista');
  assert.equal(screenEvent('/lista/feiras/abc'), 'feiras');
  assert.equal(screenEvent('/mercado/sem-codigo'), 'mercado');
  assert.equal(screenEvent('/receitas/123/editar'), 'receitas');
  assert.equal(screenEvent('/admin'), null, 'quem administra não infla os números');
  assert.equal(screenEvent('/qualquer'), null);
  for (const e of EVENTS) assert.match(e.id, /^[a-z0-9_]{1,40}$/);
  assert.equal(new Set(EVENTS.map((e) => e.id)).size, EVENTS.length);
});

test('uso: guarda no aparelho, envia a soma e não perde o que chegou no meio', async () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
  const sent: unknown[] = [];
  let mode: 'ok' | 'fail' = 'fail';
  const usage = createUsage({
    storage,
    today: () => TODAY,
    send: async (events) => {
      if (mode === 'fail') throw new Error('sem rede');
      sent.push(events);
      usage.track('lista');
    },
  });
  usage.track('lista');
  usage.track('lista');
  usage.track('finalizou');
  await usage.flush();
  assert.deepEqual(sent, [], 'falha não derruba o app');
  mode = 'ok';
  await usage.flush();
  assert.deepEqual(sent[0], [
    { day: TODAY, event: 'lista', count: 2 },
    { day: TODAY, event: 'finalizou', count: 1 },
  ]);
  await usage.flush();
  assert.deepEqual(sent[1], [{ day: TODAY, event: 'lista', count: 1 }]);
  usage.track('lista');
  usage.clear();
  assert.equal(map.size, 0);
  map.set('feira.uso', '{quebrado');
  usage.track('lista');
  assert.equal(JSON.parse(map.get('feira.uso')!)[`${TODAY}|lista`], 1, 'dado corrompido não trava');
});

test('uso: dias muito antigos são descartados sem internet', async () => {
  const map = new Map([['feira.uso', JSON.stringify({ '2026-09-01|lista': 4 })]]);
  const sent: unknown[] = [];
  const usage = createUsage({
    storage: {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    },
    today: () => TODAY,
    send: async (e) => void sent.push(e),
  });
  await usage.flush();
  assert.deepEqual(sent, []);
});
