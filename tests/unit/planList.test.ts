// Comprar e concluir uma feira: o que vai para a lista, quando ela fica velha e o que se guarda no fim.
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createItem, isOnList, remove, updateItem, type ItemInput } from '../../src/domain/items';
import {
  assertFreeName,
  concludePlan,
  createPlan,
  evaluatePlans,
  listState,
  planRecipe,
  releasePlan,
  renameInList,
  reopenPlan,
  sendPlan,
  updatePlan,
} from '../../src/domain/plans';
import { createRecipe, parseIngredient, type Pantry } from '../../src/domain/recipes';
import type { Item, Plan, PlanEntry, Price, Recipe } from '../../src/domain/types';

const T0 = Date.UTC(2026, 11, 1);
const TODAY = '2026-12-26';
let count = 0;
const newId = () => `id${++count}`;
const ids = () => ({ id: newId(), now: T0 });
const ctx = { newId, now: T0 + 1000 };

const stock = (name: string, patch: ItemInput = {}): Item => createItem({ name, ...patch }, ids());
const recipe = (name: string, ...lines: string[]) =>
  createRecipe({ name, ingredients: lines.map(parseIngredient) }, ids());
const plan = (name: string, plannedOn: string | null = null) => createPlan({ name, plannedOn }, ids());
const add = (to: Plan, what: Recipe): PlanEntry => planRecipe(to, what, 1, [], ids());
const home = (items: Item[] = []): Pantry => ({ items, prices: [], products: [], today: TODAY });

/** A despensa depois de salvar as mudanças. */
const saved = (items: Item[], changed: Item[]) => [
  ...items.filter((i) => !changed.some((c) => c.id === i.id)),
  ...changed,
];
const onList = (items: Item[]) =>
  items
    .filter(isOnList)
    .map((i) => [i.name, i.listNote])
    .sort();

test('enviar anota a feira, cria o que não existe, guarda a previsão e não mexe no estoque', () => {
  const bread = recipe('Pão', '800 g de farinha de trigo', '2 ovos');
  const flour = stock('Farinha de trigo', { quantity: 1, unit: 'kg' });
  const soon = plan('Antes', '2027-01-01');
  const late = plan('Depois', '2027-01-09');
  const entries = [add(soon, bread), add(late, bread)];
  const [, report] = evaluatePlans([soon, late], entries, [bread], home([flour]));
  assert.equal(listState(report!, [flour]), 'none');

  const sent = sendPlan(report!, [flour], [], ctx);
  const items = saved([flour], sent.items);
  assert.deepEqual(onList(items), [
    ['Farinha de trigo', 'Depois: 600 g'],
    ['Ovos', 'Depois: 2 un'],
  ]);
  // A outra feira reserva 800 g na conta, mas o que está guardado em casa continua 1 kg.
  const kept = items.find((i) => i.id === flour.id)!;
  assert.deepEqual([kept.quantity, kept.unit, kept.status], [1, 'kg', 'tem']);
  assert.equal(sent.plan.forecastCents, 0);
  assert.equal(listState(report!, items), 'current');
});

test('duas feiras somam na mesma linha; mudar a feira deixa a lista velha e atualizar arruma', () => {
  const bread = recipe('Pão', '500 g de farinha de trigo');
  const cake = recipe('Bolo', '3 ovos');
  const a = plan('A', '2027-01-01');
  const b = plan('B', '2027-01-02');
  const first = add(a, bread);
  const entries = [first, add(a, cake), add(b, bread)];
  const report = (items: Item[], list = entries) => evaluatePlans([a, b], list, [bread, cake], home(items));

  let items = saved([], sendPlan(report([])[0]!, [], [], ctx).items);
  items = saved(items, sendPlan(report(items)[1]!, items, [], ctx).items);
  assert.deepEqual(onList(items), [
    ['Farinha de trigo', 'A: 500 g; B: 500 g'],
    ['Ovos', 'A: 3 un'],
  ]);

  const changed = [remove(first), ...entries.slice(1)];
  const after = report(items, changed)[0]!;
  assert.equal(listState(after, items), 'outdated');
  const sent = sendPlan(after, items, [], ctx);
  items = saved(items, sent.items);
  assert.deepEqual(sent.stale, ['Farinha de trigo']);
  // A anotação da feira A sai; o item continua na lista, porque falta em casa e a feira B o pede.
  assert.deepEqual(onList(items), [
    ['Farinha de trigo', 'B: 500 g'],
    ['Ovos', 'A: 3 un'],
  ]);
  assert.equal(listState(report(items, changed)[0]!, items), 'current');
});

test('o mesmo ingrediente em medidas que não se somam vira um item só', () => {
  const soup = recipe('Sopa', '2 cenoura', '300 g de cenoura');
  const week = plan('Semana');
  const [report] = evaluatePlans([week], [add(week, soup)], [soup], home());
  const sent = sendPlan(report!, [], [], ctx);
  assert.equal(sent.items.length, 1);
  assert.equal(sent.items[0]!.listNote, 'Semana: 2 un + 300 g');
  assert.equal(listState(report!, sent.items), 'current');
});

test('renomear leva a anotação junto; soltar a feira tira a anotação sem tirar o que está no carrinho', () => {
  const week = plan('Semana');
  const eggs = updateItem(stock('Ovos'), { onList: true, listNote: 'Semana: 2 un' });
  const milk = updateItem(stock('Leite'), { onList: true, listNote: 'Pudim; Semana: 1 L' });
  const rice = updateItem(stock('Arroz'), { onList: true, checked: true, listNote: 'Semana: 1 kg' });

  const renamed = updatePlan(week, { name: 'Natal', plannedOn: null });
  const moved = renameInList(week, renamed, [eggs, milk, rice]);
  assert.deepEqual(
    moved.map((i) => i.listNote),
    ['Natal: 2 un', 'Pudim; Natal: 1 L', 'Natal: 1 kg'],
  );

  const [a, b, c] = releasePlan(week, [eggs, milk, rice]);
  // Só estava na lista por causa da feira: sai.
  assert.deepEqual([a!.onList, a!.listNote], [false, null]);
  assert.deepEqual([b!.onList, b!.listNote], [true, 'Pudim']);
  assert.deepEqual([c!.onList, c!.checked, c!.listNote], [true, true, null]);
});

test('concluir guarda a previsão e a compra e tira a feira da conta; reabrir volta', () => {
  const week = plan('Semana');
  const sent = { ...week, forecastCents: 5000 };
  const report = (p: Plan) => ({ plan: p, cents: 0 });
  const done = concludePlan(report(sent), 'compra-1', { today: TODAY, now: T0 + 5000 });
  assert.deepEqual([done.doneOn, done.purchaseId, done.forecastCents], [TODAY, 'compra-1', 5000]);
  assert.ok(done.changedAt > sent.changedAt);
  assert.deepEqual(evaluatePlans([done], [], [], home()), []);
  // Nunca enviada: fica a previsão do momento.
  assert.equal(concludePlan({ plan: week, cents: 700 }, null, { today: TODAY }).forecastCents, 700);
  const open = reopenPlan(done);
  assert.deepEqual([open.doneOn, open.purchaseId, open.forecastCents], [null, null, 5000]);
});

test('atualizar depois de comprar não troca a previsão pelo que sobrou', () => {
  const week = { ...plan('Semana'), forecastCents: 5000 };
  const report = { ...evaluatePlans([week], [], [], home())[0]!, cents: 100 };
  const bought = { kind: 'bought', deletedAt: null, changedAt: '2027-01-01T00:00:00.000Z' } as Price;
  assert.equal(sendPlan(report, [], [bought], ctx).plan.forecastCents, 5000);
  assert.equal(sendPlan(report, [], [], ctx).plan.forecastCents, 100);
});

test('duas feiras abertas não podem ter o mesmo nome', () => {
  const week = plan('Semana');
  assert.throws(() => assertFreeName(plan('semana'), [week]), /nome/);
  assert.doesNotThrow(() => assertFreeName(week, [week]));
  assert.doesNotThrow(() => assertFreeName(plan('semana'), [{ ...week, doneOn: TODAY }]));
});
