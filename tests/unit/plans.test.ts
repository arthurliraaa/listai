import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createItem, remove, type ItemInput } from '../../src/domain/items';
import {
  createPlan,
  evaluatePlans,
  planItem,
  planRecipe,
  setPlanRecipe,
  updatePlan,
} from '../../src/domain/plans';
import { createRecipe, parseIngredient, type Pantry } from '../../src/domain/recipes';
import { notePrice } from '../../src/domain/shopping';
import type { Item, Plan, PlanEntry, Price, Product, Recipe } from '../../src/domain/types';

const T0 = Date.UTC(2026, 11, 1);
const TODAY = '2026-12-26';
let count = 0;
const newId = () => `id${++count}`;
const ids = () => ({ id: newId(), now: T0 });

const stock = (name: string, patch: ItemInput = {}): Item => createItem({ name, ...patch }, ids());
const recipe = (name: string, ...lines: string[]) =>
  createRecipe({ name, ingredients: lines.map(parseIngredient) }, ids());
const plan = (name: string, plannedOn: string | null = null, limit: string | null = null) =>
  createPlan({ name, plannedOn, limit }, ids());
const add = (to: Plan, what: Recipe | string, times = 1): PlanEntry =>
  typeof what === 'string' ? planItem(to, what, ids()) : planRecipe(to, what, times, [], ids());

/** Despensa com preços anotados de produtos com tamanho. */
function pantry(items: Item[] = [], packs: [string, string, string, number][] = []): Pantry {
  const products: Product[] = [];
  const prices: Price[] = [];
  for (const [itemName, size, sizeUnit, cents] of packs) {
    const changes = notePrice(
      {
        itemName,
        product: { size, sizeUnit },
        marketId: 'a',
        cents,
        per: 'un',
        quantity: 1,
        happenedOn: TODAY,
      },
      { items, products },
      { newId, now: T0 },
    );
    products.push(...(changes.products ?? []));
    prices.push(...(changes.prices ?? []));
  }
  return { items, prices, products, today: TODAY, marketId: 'a' };
}

const brief = (report: ReturnType<typeof evaluatePlans>[number]) =>
  report.lines.map((l) => [l.name, l.state, l.purchase?.label ?? '']);

test('ingrediente repetido soma numa linha, e a receita pode entrar em meia ou em dobro', () => {
  const bread = recipe('Pão', '500 g de farinha de trigo', '2 ovos');
  const cake = recipe('Bolo', '1 kg de farinha de trigo');
  const week = plan('Semana');
  const entries = [add(week, bread, 2), add(week, cake, 0.5), add(week, '250 g de farinha de trigo')];
  const [report] = evaluatePlans([week], entries, [bread, cake], pantry());
  assert.deepEqual(brief(report!), [
    ['Farinha de trigo', 'missing', '1,75 kg'],
    ['Ovos', 'missing', '4 un'],
  ]);
  assert.deepEqual(report!.lines[0]!.sources, ['Pão', 'Bolo', 'Avulso']);
});

test('remover a receita tira só a parte dela; o avulso fica', () => {
  const bread = recipe('Pão', '500 g de farinha de trigo', '2 ovos');
  const week = plan('Semana');
  const fromRecipe = add(week, bread);
  const loose = add(week, '1 kg de farinha de trigo');
  const [report] = evaluatePlans([week], [remove(fromRecipe), loose], [bread], pantry());
  assert.deepEqual(brief(report!), [['Farinha de trigo', 'missing', '1 kg']]);
});

test('a feira mais próxima fica com o que há em casa; as outras veem o que sobra', () => {
  const bread = recipe('Pão', '600 g de farinha de trigo', '4 ovos');
  const home = pantry([
    stock('Farinha de trigo', { quantity: 1, unit: 'kg' }),
    stock('Ovo', { quantity: 6, unit: 'un' }),
  ]);
  const late = plan('Depois', '2027-01-20');
  const soon = plan('Antes', '2027-01-05');
  const undated = plan('Sem data');
  const entries = [add(late, bread), add(soon, bread), add(undated, bread)];
  const reports = evaluatePlans([undated, late, soon], entries, [bread], home);

  assert.deepEqual(
    reports.map((r) => r.plan.name),
    ['Antes', 'Depois', 'Sem data'],
  );
  assert.deepEqual(brief(reports[0]!), [
    ['Farinha de trigo', 'have', ''],
    ['Ovos', 'have', ''],
  ]);
  assert.deepEqual(brief(reports[1]!), [
    ['Farinha de trigo', 'short', '200 g'],
    ['Ovos', 'short', '2 un'],
  ]);
  assert.deepEqual(brief(reports[2]!), [
    ['Farinha de trigo', 'missing', '600 g'],
    ['Ovos', 'missing', '4 un'],
  ]);
  assert.deepEqual(reports[0]!.takenBy, []);
  assert.deepEqual(reports[1]!.takenBy, ['Antes']);
  // A despensa de verdade não é alterada pela conta.
  assert.equal(home.items[0]!.quantity, 1);

  // Mudar a data muda quem fica com o estoque.
  const moved = updatePlan(late, { name: 'Depois', plannedOn: '2027-01-01' });
  const after = evaluatePlans([moved, soon], entries, [bread], home);
  assert.equal(after[0]!.plan.name, 'Depois');
  assert.equal(after[0]!.lines[0]!.state, 'have');
  assert.equal(after[1]!.lines[0]!.state, 'short');
});

test('feira concluída ou excluída não segura estoque', () => {
  const bread = recipe('Pão', '1 kg de farinha de trigo');
  const home = pantry([stock('Farinha de trigo', { quantity: 1, unit: 'kg' })]);
  const done = { ...plan('Feita', '2027-01-01'), doneOn: TODAY };
  const gone = remove(plan('Excluída', '2027-01-02'));
  const open = plan('Aberta', '2027-01-03');
  const entries = [add(done, bread), add(gone, bread), add(open, bread)];
  const reports = evaluatePlans([done, gone, open], entries, [bread], home);
  assert.deepEqual(
    reports.map((r) => [r.plan.name, r.lines[0]!.state]),
    [['Aberta', 'have']],
  );
});

test('item "Tem" sem quantidade conta como suficiente e não reserva', () => {
  const bread = recipe('Pão', '500 g de farinha de trigo');
  const home = pantry([stock('Farinha de trigo')]);
  const a = plan('A', '2027-01-01');
  const b = plan('B', '2027-01-02');
  const reports = evaluatePlans([a, b], [add(a, bread), add(b, bread)], [bread], home);
  assert.deepEqual(
    reports.map((r) => r.lines[0]!.state),
    ['have', 'have'],
  );
  assert.deepEqual(reports[1]!.takenBy, []);
});

test('avulso sem quantidade é "comprar uma unidade", mesmo tendo em casa', () => {
  const home = pantry(
    [stock('Café', { quantity: 2, unit: 'un' }), stock('Farinha de trigo', { quantity: 1, unit: 'kg' })],
    [['Café', '500', 'g', 1800]],
  );
  const bread = recipe('Pão', '500 g de farinha de trigo');
  const week = plan('Semana');
  const entries = [add(week, 'café'), add(week, bread), add(week, 'farinha de trigo')];
  const [report] = evaluatePlans([week], entries, [bread], home);
  assert.deepEqual(brief(report!), [
    ['Farinha de trigo', 'missing', '1 un'],
    ['Café', 'missing', '1 × 500 g'],
  ]);
  assert.equal(report!.lines[1]!.purchase!.cents, 1800);
  assert.deepEqual(report!.lines[0]!.sources, ['Pão', 'Avulso']);
});

test('previsão e limite: passa, pode passar (há item sem preço) ou cabe', () => {
  const bread = recipe('Pão', '1,5 kg de farinha de trigo');
  const home = pantry([], [['Farinha de trigo', '1', 'kg', 600]]);
  const evaluate = (limit: string | null, ...extra: string[]) => {
    const week = plan('Semana', null, limit);
    const entries = [add(week, bread), ...extra.map((e) => add(week, e))];
    return evaluatePlans([week], entries, [bread], home)[0]!;
  };
  const free = evaluate(null);
  assert.deepEqual([free.cents, free.unpriced, free.limit], [1200, 0, 'none']);
  assert.equal(evaluate('10,00').limit, 'over');
  assert.equal(evaluate('12,00').limit, 'within');
  const unknown = evaluate('50,00', '1 kg de carne');
  assert.deepEqual([unknown.cents, unknown.unpriced, unknown.limit], [1200, 1, 'maybe']);
});

test('receita excluída não pede nada e é avisada; receita repetida soma e é avisada', () => {
  const bread = recipe('Pão', '500 g de farinha de trigo');
  const cake = recipe('Bolo', '3 ovos');
  const week = plan('Semana', '2026-12-20');
  const twice = [add(week, bread), add(week, bread)];
  const orphan = add(week, cake);
  const [report] = evaluatePlans([week], [...twice, orphan], [bread, remove(cake)], pantry());
  assert.deepEqual(brief(report!), [['Farinha de trigo', 'missing', '1 kg']]);
  assert.deepEqual(report!.gone, [orphan]);
  assert.deepEqual(report!.repeated, ['Pão']);
  assert.equal(report!.overdue, true);
});

test('adicionar de novo a mesma receita troca a quantidade em vez de duplicar', () => {
  const bread = recipe('Pão', '500 g de farinha de trigo');
  const week = plan('Semana');
  const first = planRecipe(week, bread, 1, [], ids());
  const again = planRecipe(week, bread, 3, [first], ids());
  assert.equal(again.id, first.id);
  assert.equal(again.times, 3);
  assert.ok(again.changedAt > first.changedAt);
  assert.notEqual(planRecipe(week, bread, 1, [remove(first)], ids()).id, first.id);
});

test('feira e avulso inválidos são recusados com uma mensagem clara', () => {
  assert.throws(() => plan('  '), /nome/);
  assert.throws(() => plan('A', '2027-02-30'), /[Dd]ata/);
  assert.throws(() => plan('A', null, 'muito'), /[Ll]imite/);
  assert.equal(plan('A', '', '').limitCents, null);
  assert.equal(plan('A', '', '150,00').limitCents, 15000);
  const week = plan('Semana');
  assert.throws(() => planItem(week, '   ', ids()), /comprar/);
  assert.throws(() => planItem(week, 'x'.repeat(61), ids()), /60/);
  assert.throws(() => planRecipe(week, recipe('Pão', '1 ovo'), 7, [], ids()), /[Qq]uantidade|vezes/);
  const loose = planItem(week, '500 g de farinha', ids());
  assert.deepEqual([loose.kind, loose.name, loose.quantity, loose.unit], ['item', 'Farinha', 500, 'g']);
});

test('escolher a quantidade junta a receita que entrou duas vezes', () => {
  const bread = recipe('Pão', '500 g de farinha de trigo');
  const week = plan('Semana');
  const twice = [add(week, bread), add(week, bread)];
  const [kept, extra] = setPlanRecipe(week, bread, 2, twice, ids());
  assert.deepEqual([kept!.id, kept!.times, kept!.deletedAt], [twice[0]!.id, 2, null]);
  assert.equal(extra!.id, twice[1]!.id);
  assert.ok(extra!.deletedAt);
});
