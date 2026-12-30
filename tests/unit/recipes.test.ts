import assert from 'node:assert/strict';
import { test } from 'vitest';
import { mergeIntoHouse } from '../../src/domain/household';
import { createItem, isOnList, setStatus, updateItem, type ItemInput } from '../../src/domain/items';
import {
  addMissingToList,
  alreadyListed,
  checkRecipe,
  cookRecipe,
  createRecipe,
  parseAmountText,
  parseIngredient,
  suggestRecipe,
  summary,
  updateRecipe,
  type Pantry,
} from '../../src/domain/recipes';
import { fromRow, toRow } from '../../src/domain/rows';
import { notePrice } from '../../src/domain/shopping';
import type { Item, Price, Product } from '../../src/domain/types';
import { amountOf, convert, densityOf, equivalence, formatAmount } from '../../src/domain/units';

const T0 = Date.UTC(2026, 10, 1);
const TODAY = '2026-11-28';
let count = 0;
const newId = () => `id${++count}`;

const stock = (name: string, patch: ItemInput = {}): Item =>
  createItem({ name, ...patch }, { id: newId(), now: T0 });
const recipe = (lines: string[], name = 'Pão caseiro') =>
  createRecipe({ name, ingredients: lines.map(parseIngredient) }, { id: newId(), now: T0 });

/** Despensa com preços anotados de produtos com tamanho. */
function pantry(items: Item[], packs: [string, string, string, number][] = []): Pantry {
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
const states = (lines: ReturnType<typeof checkRecipe>) => lines.map((l) => [l.name, l.state]);

test('lê ingredientes escritos como nas receitas', () => {
  const cases: [string, number | null, string | null, string][] = [
    ['500 g de farinha de trigo', 500, 'g', 'Farinha de trigo'],
    ['500g farinha', 500, 'g', 'Farinha'],
    ['1,5 kg de carne', 1.5, 'kg', 'Carne'],
    ['2 xícaras (chá) de leite', 2, 'xícara', 'Leite'],
    ['1 xícara de chá de leite', 1, 'xícara', 'Leite'],
    ['1 xícara de chá preto', 1, 'xícara', 'Chá preto'],
    ['1/2 xícara de açúcar', 0.5, 'xícara', 'Açúcar'],
    ['1 e 1/2 xícara de óleo', 1.5, 'xícara', 'Óleo'],
    ['meia xícara de água', 0.5, 'xícara', 'Água'],
    ['2 colheres de sopa de manteiga', 2, 'colher de sopa', 'Manteiga'],
    ['1 colher (chá) de sal', 1, 'colher de chá', 'Sal'],
    ['3 ovos', 3, 'un', 'Ovos'],
    ['2 laranjas', 2, 'un', 'Laranjas'],
    ['1 l de leite', 1, 'L', 'Leite'],
    ['- 2 dentes de alho', 2, 'dente', 'Alho'],
    ['1 sachê de fermento biológico seco (10 g)', 1, 'sachê', 'Fermento biológico seco'],
    ['uma lata de leite condensado', 1, 'lata', 'Leite condensado'],
    ['Sal a gosto', null, null, 'Sal'],
    ['cheiro verde', null, null, 'Cheiro verde'],
  ];
  for (const [line, quantity, unit, name] of cases)
    assert.deepEqual(parseIngredient(line), { name, quantity, unit }, line);
});

test('quantidade digitada aceita frações e recusa texto', () => {
  assert.equal(parseAmountText('1/2'), 0.5);
  assert.equal(parseAmountText('1 1/2'), 1.5);
  assert.equal(parseAmountText('2,5'), 2.5);
  assert.equal(parseAmountText(' '), null);
  for (const bad of ['muito', '0', '2 kg', '1/0']) assert.throws(() => parseAmountText(bad), /inválida/, bad);
});

test('conversões entre medidas caseiras, volume e peso', () => {
  assert.deepEqual(amountOf(2, 'xícara'), { dim: 'volume', value: 480 });
  assert.equal(densityOf('Farinha de trigo integral'), 0.5);
  assert.equal(densityOf('Salsa'), null);
  assert.equal(convert({ dim: 'volume', value: 240 }, 'mass', densityOf('farinha de trigo')), 120);
  assert.equal(convert({ dim: 'volume', value: 240 }, 'mass', null), null);
  assert.equal(formatAmount({ dim: 'mass', value: 1500 }), '1,5 kg');
  assert.equal(equivalence(2, 'xícara', 'Farinha de trigo'), '480 ml, cerca de 240 g');
  assert.equal(equivalence(2, 'colher de sopa', 'Óleo'), '30 ml');
  assert.equal(equivalence(500, 'g', 'Farinha'), '');
});

test('receita é validada', () => {
  assert.throws(
    () => createRecipe({ name: '', ingredients: [parseIngredient('1 ovo')] }, { id: 'r' }),
    /nome à receita/,
  );
  assert.throws(() => createRecipe({ name: 'X', ingredients: [] }, { id: 'r' }), /pelo menos um ingrediente/);
  assert.throws(
    () => createRecipe({ name: 'X', ingredients: [{ name: ' ', quantity: 1, unit: 'g' }] }, { id: 'r' }),
    /sem nome/,
  );
  const saved = recipe(['sal a gosto']);
  const changed = updateRecipe(saved, {
    name: 'Outro',
    ingredients: [{ name: 'Ovo', quantity: 2, unit: null }],
  });
  assert.equal(changed.ingredients[0]?.unit, 'un');
  assert.ok(changed.changedAt > saved.changedAt);
});

test('confere a receita com a despensa', () => {
  const items = [
    stock('Farinha de trigo', { quantity: 200, unit: 'g' }),
    stock('Açúcar'),
    stock('Óleo', { status: 'acabando' }),
    stock('Ovo', { quantity: 12, unit: 'un' }),
    stock('Leite', { status: 'falta' }),
    stock('Queijo', { quantity: 2, unit: 'pacote' }),
    stock('Iogurte', { expiresOn: '2026-11-20' }),
  ];
  const lines = checkRecipe(
    recipe([
      '500 g de farinha de trigo',
      '1 colher de sopa de açúcar',
      '2 colheres de sopa de óleo',
      '3 ovos',
      '1 xícara de leite',
      '200 g de queijo',
      '1 pote de iogurte',
      '300 ml de água',
      '10 g de fermento',
    ]),
    1,
    pantry(items),
  );
  assert.deepEqual(states(lines), [
    ['Farinha de trigo', 'short'],
    ['Açúcar', 'have'],
    ['Óleo', 'check'],
    ['Ovos', 'have'],
    ['Leite', 'missing'],
    ['Queijo', 'check'],
    ['Iogurte', 'check'],
    ['Água', 'free'],
    ['Fermento', 'missing'],
  ]);
  assert.deepEqual(lines[0]?.short, { dim: 'mass', value: 300 });
});

test('converte medidas e embalagens para saber quanto comprar', () => {
  const items = [
    stock('Farinha de trigo', { quantity: 1, unit: 'un' }),
    stock('Leite condensado', { quantity: 2, unit: 'un' }),
  ];
  const home = pantry(items, [
    ['Farinha de trigo', '1', 'kg', 549],
    ['Leite condensado', '395', 'g', 799],
    ['Fermento biológico', '10', 'g', 129],
  ]);
  // 1 pacote de 1 kg em casa; 10 xícaras pedem 1,2 kg: faltam 200 g, compra mais um pacote.
  const lines = checkRecipe(
    recipe([
      '10 xícaras de farinha de trigo',
      '1 lata de leite condensado',
      '2 colheres de sopa de fermento biológico',
    ]),
    1,
    home,
  );
  assert.deepEqual(states(lines), [
    ['Farinha de trigo', 'short'],
    ['Leite condensado', 'have'],
    ['Fermento biológico', 'missing'],
  ]);
  assert.deepEqual(lines[0]?.purchase, { label: '1 × 1 kg', cents: 549 });
  // 30 ml de fermento seco pesam cerca de 20 g: dois sachês de 10 g.
  assert.deepEqual(lines[2]?.purchase, { label: '2 × 10 g', cents: 258 });
  assert.deepEqual(summary(lines), { buying: [lines[0], lines[2]], check: 0, cents: 807, unpriced: 0 });
});

test('o mesmo ingrediente citado duas vezes é somado, e a escala vale', () => {
  const items = [stock('Açúcar', { quantity: 300, unit: 'g' })];
  const sweet = recipe(['200 g de açúcar', '1 xícara de açúcar']);
  assert.equal(checkRecipe(sweet, 1, pantry(items)).length, 1);
  assert.equal(checkRecipe(sweet, 0.5, pantry(items))[0]?.state, 'have');
  const [line] = checkRecipe(sweet, 1, pantry(items));
  assert.equal(line?.state, 'short');
  assert.equal(Math.round((line?.short as { value: number }).value), 80);
});

test('sem tamanho de embalagem conhecido, não inventa preço', () => {
  const items = [stock('Ovo', { status: 'falta' })];
  const home = pantry(items);
  home.prices.push(
    ...(notePrice(
      { itemName: 'Ovo', marketId: 'a', cents: 1500, per: 'un', quantity: 1, happenedOn: TODAY },
      { items, products: [] },
      { newId },
    ).prices ?? []),
  );
  const [line] = checkRecipe(recipe(['3 ovos']), 1, home);
  assert.deepEqual(line?.purchase, { label: '3 un', cents: null });
});

test('manda o que falta para a lista, sem repetir itens', () => {
  const flour = stock('Farinha de trigo', { quantity: 200, unit: 'g' });
  const items = [flour];
  const bread = recipe(['500 g de farinha de trigo', '10 g de fermento', 'sal a gosto']);
  const lines = checkRecipe(bread, 1, pantry(items));
  assert.equal(alreadyListed(bread, lines), false);
  const sent = addMissingToList(bread, lines, { newId });
  assert.deepEqual(
    sent.map((i) => [i.name, i.status, isOnList(i), i.listNote]),
    [
      ['Farinha de trigo', 'tem', true, 'Pão caseiro: 300 g'],
      ['Fermento', 'falta', true, 'Pão caseiro: 10 g'],
      ['Sal', 'falta', true, 'Pão caseiro'],
    ],
  );
  assert.equal(sent[0]?.id, flour.id);
  assert.equal(alreadyListed(bread, checkRecipe(bread, 1, pantry(sent))), true);
  // Mudou a quantidade da receita: dá para atualizar a lista.
  assert.equal(alreadyListed(bread, checkRecipe(bread, 2, pantry(sent))), false);
  const doubled = addMissingToList(bread, checkRecipe(bread, 2, pantry(sent)), { newId });
  assert.equal(doubled[0]?.listNote, 'Pão caseiro: 800 g');
  // Outra receita com o mesmo ingrediente soma a anotação, sem apagar a primeira.
  const cake = recipe(['400 g de farinha de trigo'], 'Bolo');
  const both = addMissingToList(cake, checkRecipe(cake, 1, pantry(sent)), { newId });
  assert.equal(both[0]?.listNote, 'Pão caseiro: 300 g; Bolo: 200 g');
  // Comprado ou guardado, a anotação some.
  assert.equal(setStatus(sent[1]!, 'tem').listNote, null);
  assert.equal(updateItem(sent[0]!, { onList: false }).listNote, null);
});

test('"fiz a receita" desconta o que dá para medir', () => {
  const items = [
    stock('Farinha de trigo', { quantity: 1, unit: 'kg' }),
    stock('Leite condensado', { quantity: 2, unit: 'un' }),
    stock('Ovo', { quantity: 2, unit: 'un' }),
    stock('Sal'),
  ];
  const home = pantry(items, [['Leite condensado', '395', 'g', 799]]);
  const lines = checkRecipe(
    recipe([
      '500 g de farinha de trigo',
      '1 lata de leite condensado',
      '3 ovos',
      '1 colher de chá de sal',
      '300 ml de água',
    ]),
    1,
    home,
  );
  const result = cookRecipe(lines, home, { newId });
  assert.deepEqual(
    result.items.map((i) => [i.name, i.status, i.quantity, i.unit]),
    [
      ['Farinha de trigo', 'tem', 0.5, 'kg'],
      ['Leite condensado', 'tem', 1, 'un'],
      ['Ovo', 'falta', null, null],
    ],
  );
  assert.deepEqual(result.untouched, ['Sal']);
  assert.equal(result.events.length, 3);
});

test('sugere a receita que aproveita o que vence', () => {
  const items = [stock('Tomate', { expiresOn: '2026-11-30' }), stock('Cebola')];
  const sauce = recipe(['6 tomates', '1 cebola'], 'Molho caseiro');
  const other = recipe(['1 cebola'], 'Cebola assada');
  const found = suggestRecipe([other, sauce], pantry(items));
  assert.equal(found?.recipe.name, 'Molho caseiro');
  assert.equal(found?.expiry.days, 2);
  assert.equal(suggestRecipe([other], pantry(items)), null);
});

test('receita vai ao banco e volta; ingredientes malformados são ignorados', () => {
  const saved = recipe(['2 ovos', 'sal a gosto']);
  const row = toRow('recipes', saved, 'casa');
  assert.deepEqual(fromRow('recipes', row), saved);
  const broken = fromRow('recipes', {
    ...row,
    ingredients: [null, { name: 3 }, { name: 'Ovo', quantity: 'x', unit: 'balde' }],
  });
  assert.deepEqual(broken.ingredients, [{ name: 'Ovo', quantity: null, unit: null }]);
  assert.deepEqual(fromRow('recipes', { ...row, ingredients: 'nada' }).ingredients, []);
});

test('levar para a casa não repete receita de mesmo nome', () => {
  const lists = { items: [], events: [], markets: [], products: [], prices: [], meals: [], budgets: [] };
  const empty = { ...lists, recipes: [], plans: [], planEntries: [] };
  const merged = mergeIntoHouse(
    { ...empty, recipes: [recipe(['1 ovo']), recipe(['1 ovo'], 'Bolo')] },
    { ...empty, recipes: [recipe(['2 ovos'], 'pão caseiro')] },
    newId,
  );
  assert.deepEqual(
    merged.recipes.map((r) => r.name),
    ['Bolo'],
  );
});
