// Onde comprar, limite do mês, gasto por setor, preço bom, desperdício em reais, quantidade mínima,
// ordem dos setores, quem fez o quê e cardápio.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { currentBudget, setBudget } from '../../src/domain/budget';
import { compareMarkets } from '../../src/domain/compareMarkets';
import { whatToEat } from '../../src/domain/eat';
import { IDEAS } from '../../src/domain/ideas';
import { signItems } from '../../src/domain/credit';
import { wasteReport } from '../../src/domain/events';
import { consumeOne, createItem, groupBySector, updateItem } from '../../src/domain/items';
import { createMarket, createProduct, setSectorOrder } from '../../src/domain/market';
import { createMeal, menuDays, menuPlan } from '../../src/domain/menu';
import { applyMinimum, belowMinimum } from '../../src/domain/minimum';
import { finishShopping } from '../../src/domain/shopping';
import { sectorOrder } from '../../src/domain/sectors';
import { spendingBySector } from '../../src/domain/spending';
import type { Item, Market, Price, Recipe, StockEvent } from '../../src/domain/types';
import { priceVerdict } from '../../src/domain/verdict';
import { wasteCents } from '../../src/domain/wasteCost';

let n = 0;
const newId = () => `id${++n}`;
const item = (name: string, more: Partial<Item> = {}): Item => ({
  ...createItem({ name, status: 'falta' }, { id: newId() }),
  ...more,
});
const price = (of: Item | string, marketId: string, cents: number, more: Partial<Price> = {}): Price => ({
  id: newId(),
  changedAt: '2026-12-01T12:00:00.000Z',
  deletedAt: null,
  itemId: typeof of === 'string' ? null : of.id,
  itemName: typeof of === 'string' ? of : of.name,
  productId: null,
  marketId,
  cents,
  per: 'un',
  quantity: 1,
  kind: 'seen',
  happenedOn: '2026-12-01',
  expiresOn: null,
  purchaseId: null,
  ...more,
});
const market = (id: string): Market => createMarket({ name: id }, { id });
const today = '2026-12-29';

// Onde comprar ------------------------------------------------------------------------------------

test('compara o total da lista em cada mercado, do menor para o maior', () => {
  const rice = item('Arroz');
  const milk = item('Leite');
  const { rows, unknown } = compareMarkets(
    [rice, milk],
    [price(rice, 'A', 2000), price(milk, 'A', 500), price(rice, 'B', 1800), price(milk, 'B', 600)],
    [],
    [market('A'), market('B')],
  );
  assert.deepEqual(
    rows.map((r) => [r.market.id, r.cents, r.borrowed, r.best]),
    [
      ['B', 2400, 0, true],
      ['A', 2500, 0, false],
    ],
  );
  assert.equal(unknown, 0);
});

test('item sem preço num mercado usa o preço de outro, para um total curto não parecer barato', () => {
  const rice = item('Arroz');
  const milk = item('Leite');
  const salt = item('Sal');
  const { rows, unknown } = compareMarkets(
    [rice, milk, salt],
    [price(rice, 'A', 2000), price(milk, 'A', 500), price(rice, 'B', 2100)],
    [],
    [market('A'), market('B')],
  );
  assert.deepEqual(
    rows.map((r) => [r.market.id, r.cents, r.known, r.borrowed]),
    [
      ['A', 2500, 2, 0],
      ['B', 2600, 1, 1],
    ],
  );
  assert.equal(unknown, 1);
});

test('mercado com menos da metade dos preços não ganha o selo; o carrinho fica de fora', () => {
  const list = ['Arroz', 'Leite', 'Café'].map((name) => item(name));
  const [rice, milk, coffee] = list as [Item, Item, Item];
  const prices = [
    price(rice, 'A', 2000),
    price(milk, 'A', 500),
    price(coffee, 'A', 1500),
    price(rice, 'B', 1000),
  ];
  const markets = [market('A'), market('B')];
  const first = compareMarkets(list, prices, [], markets).rows;
  assert.deepEqual(
    first.map((r) => [r.market.id, r.best]),
    [
      ['B', false],
      ['A', false],
    ],
  );
  const inCart = price(rice, 'A', 2000, { kind: 'cart' });
  const second = compareMarkets(list, [...prices, inCart], [], markets).rows;
  assert.deepEqual(
    second.map((r) => [r.market.id, r.cents]),
    [['A', 2000]],
  );
});

test('embalagens de tamanhos diferentes são comparadas pela mesma quantidade', () => {
  const rice = item('Arroz');
  const small = createProduct({ itemName: 'Arroz', size: 1, sizeUnit: 'kg' }, { id: 'p1' });
  const big = createProduct({ itemName: 'Arroz', size: 5, sizeUnit: 'kg' }, { id: 'p5' });
  const { rows } = compareMarkets(
    [rice],
    [
      price(rice, 'A', 2500, { productId: 'p5', happenedOn: '2026-12-10' }),
      price(rice, 'B', 600, { productId: 'p1' }),
    ],
    [small, big],
    [market('A'), market('B')],
  );
  assert.deepEqual(
    rows.map((r) => [r.market.id, r.cents]),
    [
      ['A', 2500],
      ['B', 3000],
    ],
  );
});

test('totais iguais não têm mercado mais barato', () => {
  const rice = item('Arroz');
  const { rows } = compareMarkets(
    [rice],
    [price(rice, 'A', 1000), price(rice, 'B', 1000)],
    [],
    [market('A'), market('B')],
  );
  assert.equal(
    rows.some((r) => r.best),
    false,
  );
});

// Limite do mês -----------------------------------------------------------------------------------

test('limite do mês: cria, altera o mesmo registro, tira e recusa valor inválido', () => {
  const first = setBudget([], '800,00', { id: 'b1', now: 1000 });
  assert.equal(first.limitCents, 80000);
  const second = setBudget([first], '900', { id: 'b2', now: 2000 });
  assert.deepEqual([second.id, second.limitCents], ['b1', 90000]);
  assert.equal(currentBudget([setBudget([second], '', { id: 'b3', now: 3000 })]), null);
  assert.throws(() => setBudget([], 'abc', { id: 'b4' }), /Limite inválido/);
  // Duas pessoas criaram ao mesmo tempo: vale o mais recente.
  const other = setBudget([], '100', { id: 'b9', now: 9000 });
  assert.equal(currentBudget([second, other]), 10000);
});

// Gasto por setor ---------------------------------------------------------------------------------

test('gasto por setor soma só as compras pedidas, pelo setor do item', () => {
  const meat = item('Carne', { sector: 'acougue' });
  const bought = { kind: 'bought', purchaseId: 'c1' } as const;
  const rows = spendingBySector(
    [
      price(meat, 'A', 4000, { ...bought, quantity: 2 }),
      price('Banana', 'A', 500, bought),
      price(meat, 'A', 9999, { kind: 'bought', purchaseId: 'outra' }),
      price(meat, 'A', 9999),
    ],
    [meat],
    [],
    ['c1'],
  );
  assert.deepEqual(rows, [
    { sector: 'acougue', cents: 8000 },
    { sector: 'hortifruti', cents: 500 },
  ]);
});

// Preço bom ---------------------------------------------------------------------------------------

test('diz quando o preço é o menor, está acima ou abaixo do normal', () => {
  const own = [1000, 1100, 1200].map((cents, i) =>
    price('Café', 'A', cents, { happenedOn: `2026-1${i}-01` }),
  );
  const judge = (cents: number, list = own) => priceVerdict(list, [], { cents, base: 'un' }, null, today);
  assert.deepEqual(judge(900), { kind: 'lowest', count: 3 });
  assert.deepEqual(judge(1430), { kind: 'above', percent: 30, count: 3 });
  assert.equal(judge(1100), null);
  assert.equal(judge(1000), null);
  // Poucos registros, ou registros velhos, não dizem o que é normal.
  assert.equal(judge(900, own.slice(1)), null);
  assert.equal(
    judge(
      900,
      own.map((p) => ({ ...p, happenedOn: '2026-01-01' })),
    ),
    null,
  );
});

// Desperdício em reais ----------------------------------------------------------------------------

test('valor do que estragou: pela quantidade que havia em casa', () => {
  const yogurt = item('Iogurte', { status: 'tem', quantity: 3, unit: 'un' });
  const meat = item('Carne', { status: 'tem', quantity: 500, unit: 'g' });
  const plain = item('Pão', { status: 'tem' });
  const prices = [price(yogurt, 'A', 400), price(meat, 'A', 4000, { per: 'kg' }), price(plain, 'A', 900)];
  assert.equal(wasteCents(yogurt, prices, [], [yogurt]), 1200);
  assert.equal(wasteCents(meat, prices, [], [meat]), 2000);
  assert.equal(wasteCents(plain, prices, [], [plain]), 900);
  assert.equal(wasteCents(item('Sem preço'), prices, [], []), null);
  // 500 ml de uma caixa de 1 L é meia caixa.
  const milk = item('Leite', { status: 'tem', quantity: 500, unit: 'ml' });
  const box = createProduct({ itemName: 'Leite', size: 1, sizeUnit: 'L' }, { id: 'leite' });
  assert.equal(wasteCents(milk, [price(milk, 'A', 600, { productId: 'leite' })], [box], [milk]), 300);
});

test('relatório soma os reais do mês e conta o que ficou sem valor', () => {
  const event = (cents: number | null, happenedOn: string): StockEvent => ({
    id: newId(),
    itemId: 'x',
    itemName: 'Leite',
    kind: 'wasted',
    cents,
    happenedOn,
    changedAt: `${happenedOn}T10:00:00.000Z`,
    deletedAt: null,
  });
  const { months } = wasteReport(
    [event(500, '2026-12-02'), event(700, '2026-12-03'), event(null, '2026-12-04'), event(100, '2026-11-01')],
    today,
  );
  const now = months.at(-1)!;
  assert.deepEqual([now.wasted, now.cents, now.unpriced], [3, 1200, 1]);
  assert.equal(months.at(-2)!.cents, 100);
});

// Quantidade mínima -------------------------------------------------------------------------------

test('abaixo da quantidade mínima, o item entra sozinho na lista', () => {
  const milk = createItem(
    { name: 'Leite', quantity: 2, unit: 'caixa', minQuantity: 2, minUnit: 'caixa' },
    { id: 'l' },
  );
  assert.equal(belowMinimum(milk), false);
  const after = consumeOne(milk);
  assert.deepEqual([after.quantity, after.status], [1, 'acabando']);
  // Sem mínimo, usar um não muda a situação.
  assert.equal(consumeOne({ ...milk, minQuantity: null, minUnit: null }).status, 'tem');
});

test('o mínimo compara medidas equivalentes e ignora as que não se comparam', () => {
  const flour = createItem(
    { name: 'Farinha', quantity: 1, unit: 'kg', minQuantity: 500, minUnit: 'g' },
    { id: 'f' },
  );
  assert.equal(belowMinimum(flour), false);
  assert.equal(belowMinimum({ ...flour, quantity: 0.4 }), true);
  assert.equal(belowMinimum({ ...flour, quantity: 1, unit: 'pacote' }), false);
  assert.equal(belowMinimum({ ...flour, quantity: null, unit: null }), false);
  assert.equal(applyMinimum({ ...flour, status: 'falta', quantity: 0.1 }).status, 'falta');
  assert.throws(() => createItem({ name: 'Leite', minQuantity: 'dois' }, { id: 'e' }), /Quantidade/);
  assert.equal(createItem({ name: 'Leite', minQuantity: 0 }, { id: 'z' }).minQuantity, null);
});

test('comprar menos que o mínimo mantém o item na lista', () => {
  const milk = item('Leite', { checked: true, minQuantity: 2, minUnit: 'un' });
  const buy = (quantity: number) =>
    finishShopping([milk], [price(milk, 'A', 500, { kind: 'cart', quantity })], {
      purchaseId: 'c',
      today,
    }).items[0]!;
  assert.deepEqual([buy(1).status, buy(1).checked], ['acabando', false]);
  assert.equal(buy(2).status, 'tem');
});

// Ordem dos setores -------------------------------------------------------------------------------

test('a lista segue a ordem do mercado, e setor que faltar vai para o fim', () => {
  const list = [item('Arroz', { sector: 'mercearia' }), item('Sabão', { sector: 'limpeza' })];
  const made = setSectorOrder(market('A'), ['limpeza', 'mercearia']);
  assert.deepEqual(
    groupBySector(list, made.sectorOrder).map((g) => g.sector),
    ['limpeza', 'mercearia'],
  );
  assert.deepEqual(
    groupBySector(list).map((g) => g.sector),
    ['mercearia', 'limpeza'],
  );
  const order = sectorOrder(['pet', 'inexistente', 'pet']);
  assert.equal(order[0], 'pet');
  assert.equal(order.length, new Set(order).size);
  assert.equal(order.length, sectorOrder(null).length);
});

// Quem fez o quê ----------------------------------------------------------------------------------

test('guarda quem pôs na lista e quem pegou, e limpa ao sair', () => {
  const milk = createItem({ name: 'Leite' }, { id: 'l' });
  const [listed] = signItems([updateItem(milk, { onList: true })], () => milk, 'Ana');
  assert.deepEqual([listed!.addedBy, listed!.pickedBy], ['Ana', null]);
  const [picked] = signItems([updateItem(listed!, { checked: true })], () => listed!, 'Bia');
  assert.deepEqual([picked!.addedBy, picked!.pickedBy], ['Ana', 'Bia']);
  // Outra mudança no item não troca os nomes.
  const [renamed] = signItems([updateItem(picked!, { name: 'Leite integral' })], () => picked!, 'Caio');
  assert.deepEqual([renamed!.addedBy, renamed!.pickedBy], ['Ana', 'Bia']);
  const [home] = signItems([updateItem(picked!, { onList: false, checked: false })], () => picked!, 'Bia');
  assert.deepEqual([home!.addedBy, home!.pickedBy], [null, null]);
});

// Cardápio ----------------------------------------------------------------------------------------

const recipe = (id: string, name: string): Recipe => ({
  id,
  name,
  servings: null,
  ingredients: [{ name: 'Farinha', quantity: 500, unit: 'g' }],
  steps: null,
  changedAt: '2026-12-01T00:00:00.000Z',
  deletedAt: null,
});

test('cardápio: sete dias, e receita repetida soma na feira', () => {
  const bread = recipe('r1', 'Pão');
  const cake = recipe('r2', 'Bolo');
  const gone = { ...recipe('r3', 'Velha'), deletedAt: '2026-12-02T00:00:00.000Z' };
  const meals = [
    createMeal(bread, '2026-12-29', { id: 'm1' }),
    createMeal(bread, '2027-01-02', { id: 'm2' }),
    createMeal(cake, '2026-12-30', { id: 'm3' }),
    createMeal(gone, '2026-12-30', { id: 'm4' }),
    createMeal(cake, '2027-01-05', { id: 'm5' }),
  ];
  const recipes = [bread, cake, gone];
  const days = menuDays(meals, recipes, today);
  assert.deepEqual([days.length, days[0]!.day, days[6]!.day], [7, '2026-12-29', '2027-01-04']);
  assert.deepEqual(
    days[1]!.meals.map((m) => m.recipe.name),
    ['Bolo'],
  );

  const made = menuPlan(days, [], [], newId);
  assert.equal(made.plans[0]!.name, 'Cardápio 29/12 a 04/01');
  assert.equal(made.plans[0]!.plannedOn, '2026-12-29');
  assert.deepEqual(
    made.planEntries.map((e) => [e.recipeId, e.times]),
    [
      ['r1', 2],
      ['r2', 1],
    ],
  );
});

test('gerar de novo atualiza a mesma feira e mantém os avulsos', () => {
  const bread = recipe('r1', 'Pão');
  const cake = recipe('r2', 'Bolo');
  const first = menuPlan(
    menuDays([createMeal(bread, today, { id: 'm1' })], [bread, cake], today),
    [],
    [],
    newId,
  );
  const plan = first.plans[0]!;
  const loose = {
    ...first.planEntries[0]!,
    id: 'avulso',
    kind: 'item' as const,
    recipeId: null,
    times: null,
    name: 'Café',
  };
  const days = menuDays([createMeal(cake, today, { id: 'm2' })], [bread, cake], today);
  const again = menuPlan(days, [plan], [...first.planEntries, loose], newId);
  assert.equal(again.plans[0]!.id, plan.id);
  const removed = again.planEntries.filter((e) => e.deletedAt).map((e) => e.recipeId);
  const kept = again.planEntries.filter((e) => !e.deletedAt).map((e) => e.recipeId);
  assert.deepEqual([removed, kept], [['r1'], ['r2']]);
  assert.throws(() => menuPlan(menuDays([], [bread], today), [], [], newId), /Escolha/);
});

// O que tem pra comer -----------------------------------------------------------------------------

test('o que tem pra comer: agora, quase, e primeiro o que vai vencer', () => {
  const cook = (id: string, name: string, ...ingredients: string[]): Recipe => ({
    ...recipe(id, name),
    ingredients: ingredients.map((i) => ({ name: i, quantity: null, unit: null })),
  });
  const items = [
    createItem({ name: 'Ovo' }, { id: 'ovo' }),
    createItem({ name: 'Leite', expiresOn: '2026-12-30' }, { id: 'leite' }),
    createItem({ name: 'Iogurte', expiresOn: '2026-12-01' }, { id: 'velho' }),
  ];
  const pantry = { items, prices: [], products: [], today };
  const { now, almost } = whatToEat(
    [
      cook('a', 'Ovo frito', 'Ovo', 'Sal'),
      cook('b', 'Vitamina', 'Leite'),
      cook('c', 'Bolo', 'Ovo', 'Farinha'),
      cook('d', 'Nada a ver', 'Peixe'),
      cook('e', 'Longe', 'Ovo', 'P', 'Q', 'R', 'S'),
    ],
    [cook('i', 'Ovo frito', 'Ovo'), cook('j', 'Gemada', 'Ovo', 'Leite', 'Açúcar')],
    pantry,
  );
  assert.deepEqual(
    now.map((d) => [d.recipe.name, d.idea]),
    [
      ['Vitamina', false],
      ['Ovo frito', false],
    ],
  );
  assert.equal(now[0]!.expiring[0]!.item.name, 'Leite');
  assert.deepEqual(
    almost.map((d) => [d.recipe.name, d.idea, d.missing.map((l) => l.name)]),
    [
      ['Gemada', true, ['Açúcar']],
      ['Bolo', false, ['Farinha']],
    ],
  );
  // Sal marcado como falta passa a contar.
  const salt = createItem({ name: 'Sal', status: 'falta' }, { id: 'sal' });
  const again = whatToEat([cook('a', 'Ovo frito', 'Ovo', 'Sal')], [], { ...pantry, items: [...items, salt] });
  assert.deepEqual([again.now.length, again.almost.length], [0, 1]);
});

test('as ideias do app têm nome único, ingredientes entendidos e cabem numa receita', () => {
  assert.equal(new Set(IDEAS.map((r) => r.name)).size, IDEAS.length);
  for (const idea of IDEAS)
    for (const i of idea.ingredients) {
      assert.doesNotMatch(i.name, /\d|^(g|kg|ml|de) /, `${idea.name}: ${i.name}`);
      assert.ok(i.name === 'Sal' || i.quantity, `${idea.name}: ${i.name} sem quantidade`);
    }
});
