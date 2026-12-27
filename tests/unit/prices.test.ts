import assert from 'node:assert/strict';
import { test } from 'vitest';
import { isStoreCode, normalizeBarcode } from '../../src/domain/barcode';
import { createItem, isOnList, updateItem } from '../../src/domain/items';
import { createMarket, createPrice, createProduct, findProduct, suggestType } from '../../src/domain/market';
import { formatMoney, parsePrice, priceText } from '../../src/domain/money';
import {
  forecast,
  pricesFor,
  purchases,
  ranking,
  reference,
  series,
  typeOfProduct,
  unitPrice,
} from '../../src/domain/prices';
import { fromRow, toRow } from '../../src/domain/rows';
import {
  addToCart,
  finishShopping,
  leftovers,
  notePrice,
  removeFromCart,
  setInCart,
  type Changes,
  type Entry,
} from '../../src/domain/shopping';
import type { Item, Price, Product } from '../../src/domain/types';
import { lookupBarcode } from '../../src/data/lookup';

const T0 = Date.UTC(2026, 10, 1);
let count = 0;
const newId = () => `id${++count}`;

/** Uma casa em memória que aplica as mudanças devolvidas pelo domínio. */
function house(items: Item[] = []) {
  const data = { items, products: [] as Product[], prices: [] as Price[] };
  let clock = T0;
  const apply = (changes: Changes) => {
    for (const key of ['items', 'products', 'prices'] as const) {
      const map = new Map<string, { id: string }>(data[key].map((r) => [r.id, r]));
      for (const record of changes[key] ?? []) map.set(record.id, record);
      Object.assign(data, { [key]: [...map.values()] });
    }
  };
  const context = () => ({ newId, now: (clock += 1000) });
  const entry = (patch: Partial<Entry>): Entry => ({
    itemName: 'Arroz',
    marketId: 'a',
    cents: 500,
    per: 'un',
    quantity: 1,
    happenedOn: '2026-11-10',
    ...patch,
  });
  return {
    data,
    apply,
    context,
    note: (patch: Partial<Entry>) => apply(notePrice(entry(patch), data, context())),
    cart: (patch: Partial<Entry>) => apply(addToCart(entry(patch), data, context())),
    finish: (today: string, purchaseId = newId()) =>
      apply(finishShopping(data.items, data.prices, { purchaseId, today, now: context().now })),
    item: (name: string) => data.items.find((i) => i.name === name)!,
  };
}
const listItem = (name: string) => createItem({ name, status: 'falta' }, { id: newId(), now: T0 });

test('preços em reais: leitura e escrita', () => {
  assert.equal(parsePrice('4,29'), 429);
  assert.equal(parsePrice('4.29'), 429);
  assert.equal(parsePrice('R$ 1.234,56'), 123456);
  assert.equal(parsePrice('7'), 700);
  for (const bad of ['', '0', '-1', 'abc', '1,234', '4,2,9']) assert.equal(parsePrice(bad), null, bad);
  assert.equal(formatMoney(123456).replace(/\s/g, ' '), 'R$ 1.234,56');
  assert.equal(priceText(430), '4,30');
});

test('código de barras: confere o dígito e reconhece o de balança', () => {
  assert.equal(normalizeBarcode('7891000100103'), '7891000100103');
  assert.equal(normalizeBarcode('7891000100104'), null);
  assert.equal(normalizeBarcode('036000291452'), '0036000291452');
  assert.equal(normalizeBarcode('96385074'), '96385074');
  assert.equal(normalizeBarcode('123'), null);
  assert.equal(isStoreCode('2000000012345'), true);
  assert.equal(isStoreCode('7891000100103'), false);
});

test('mercado e produto são validados; o mesmo produto não é repetido', () => {
  assert.throws(() => createMarket({ name: '  ' }, { id: 'm' }), /nome ao mercado/);
  const coded = createProduct(
    { itemName: 'Leite condensado', barcode: '7891000100103', brand: 'Moça', size: '395', sizeUnit: 'g' },
    { id: 'p1' },
  );
  assert.equal(coded.name, 'Leite condensado Moça');
  assert.equal(findProduct([coded], { itemName: 'outro', barcode: '7891000100103' })?.id, 'p1');
  const loose = createProduct({ itemName: 'Arroz', brand: 'Tio', size: '1,5', sizeUnit: 'kg' }, { id: 'p2' });
  assert.equal(
    findProduct([coded, loose], { itemName: 'arroz', brand: 'tio', size: '1.5', sizeUnit: 'kg' })?.id,
    'p2',
  );
  assert.equal(findProduct([loose], { itemName: 'Arroz', brand: 'Tio', size: '5', sizeUnit: 'kg' }), null);
  assert.throws(() => createProduct({ itemName: 'Arroz', size: 'muito' }, { id: 'x' }), /Tamanho inválido/);
  assert.equal(
    suggestType('Leite Condensado Integral Moça', ['Leite', 'Leite condensado']),
    'Leite condensado',
  );
  assert.equal(suggestType('Refrigerante X', ['Leite']), 'Refrigerante X');
});

test('anotar o preço não mexe na despensa nem na lista', () => {
  const home = house();
  home.note({ itemName: 'Café' });
  assert.equal(home.data.items.length, 0);
  assert.equal(home.data.prices[0]?.kind, 'seen');
  assert.equal(home.data.prices[0]?.itemName, 'Café');
});

test('carrinho: cria o item se preciso, marca na lista e guarda a validade', () => {
  const home = house();
  home.cart({ itemName: 'Iogurte', quantity: '3', expiresOn: '2026-12-01' });
  const item = home.item('Iogurte');
  assert.equal(item.checked, true);
  assert.equal(item.sector, 'frios');
  assert.equal(isOnList(item), true);
  assert.equal(home.data.prices[0]?.itemId, item.id);

  home.finish('2026-11-12');
  const stored = home.item('Iogurte');
  assert.equal(stored.status, 'tem');
  assert.equal(stored.quantity, 3);
  assert.equal(stored.unit, 'un');
  assert.equal(stored.expiresOn, '2026-12-01');
  assert.equal(isOnList(stored), false);
  assert.equal(home.data.prices[0]?.kind, 'bought');
  assert.equal(home.data.prices[0]?.happenedOn, '2026-11-12');
});

test('desmarcar ou tirar do carrinho mantém o preço como anotado', () => {
  const home = house([listItem('Arroz')]);
  home.cart({});
  home.cart({ cents: 700 });
  const [first, second] = home.data.prices;
  home.apply(removeFromCart(first!, home.data.items, home.data.prices));
  assert.equal(home.item('Arroz').checked, true, 'ainda há outra linha no carrinho');
  home.apply(
    removeFromCart(
      home.data.prices.find((p) => p.id === second!.id)!,
      home.data.items,
      home.data.prices,
    ),
  );
  assert.equal(home.item('Arroz').checked, false);
  assert.deepEqual(
    home.data.prices.map((p) => p.kind),
    ['seen', 'seen'],
  );

  home.cart({});
  home.apply(setInCart(home.item('Arroz'), false, home.data.prices));
  assert.equal(home.data.prices.filter((p) => p.kind === 'cart').length, 0);
});

test('finalizar leva também o que foi marcado sem preço', () => {
  const home = house([listItem('Sal'), listItem('Café')]);
  home.data.items = home.data.items.map((i) => (i.name === 'Sal' ? updateItem(i, { checked: true }) : i));
  home.finish('2026-11-12');
  assert.equal(home.item('Sal').status, 'tem');
  assert.equal(home.item('Café').status, 'falta');
});

test('preço de referência: mesmo produto, mesmo mercado e depois o mais recente', () => {
  const home = house();
  home.note({ marketId: 'a', cents: 400, happenedOn: '2026-11-01' });
  home.note({ marketId: 'b', cents: 450, happenedOn: '2026-11-09' });
  assert.equal(reference(home.data.prices)?.cents, 450);
  assert.equal(reference(home.data.prices, { marketId: 'a' })?.cents, 400);
  assert.equal(reference(home.data.prices, { marketId: 'c' })?.cents, 450);
});

test('o histórico sobrevive à exclusão do item e acompanha o novo nome', () => {
  const home = house([listItem('Leite')]);
  home.cart({ itemName: 'Leite', product: { barcode: '7891000100103' } });
  const renamed = updateItem(home.item('Leite'), { name: 'Leite integral' });
  home.apply({ items: [renamed] });
  assert.equal(pricesFor(home.data.prices, renamed, home.data.items).length, 1);
  assert.equal(typeOfProduct(home.data.products[0]!, home.data.prices, home.data.items), 'Leite integral');
  home.apply({ items: [{ ...renamed, deletedAt: new Date().toISOString() }] });
  assert.equal(pricesFor(home.data.prices, { id: null, name: 'leite' }, home.data.items).length, 1);
});

test('compara pelo quilo e ordena do mais em conta', () => {
  const home = house();
  home.note({ product: { brand: 'A', size: '500', sizeUnit: 'g' }, cents: 400 });
  home.note({ product: { brand: 'B', size: '1', sizeUnit: 'kg' }, cents: 700 });
  home.note({ product: { brand: 'C' }, cents: 100 });
  const rows = ranking(home.data.prices, home.data.products);
  assert.deepEqual(
    rows.map((r) => [r.unit.cents, r.unit.base]),
    [
      [700, 'kg'],
      [800, 'kg'],
      [100, 'un'],
    ],
  );
  assert.deepEqual(unitPrice({ cents: 599, per: 'kg' }, null), { cents: 599, base: 'kg' });
  assert.equal(series(home.data.prices).length, 3);
});

test('previsão: soma o carrinho, estima o que falta e avisa o que não tem preço', () => {
  const home = house([listItem('Arroz'), listItem('Feijão'), listItem('Sal')]);
  // Feira anterior: 4 pacotes de arroz e 1 de feijão.
  home.cart({ itemName: 'Arroz', cents: 500, quantity: 4, happenedOn: '2026-11-01' });
  home.cart({ itemName: 'Feijão', cents: 800, happenedOn: '2026-11-01' });
  home.finish('2026-11-01', 'feira-1');
  assert.equal(purchases(home.data.prices)[0]?.total, 2800);

  home.apply({
    items: home.data.items.map((i) => updateItem(i, { status: 'falta', onList: false, checked: false })),
  });
  let next = forecast(home.data.items, home.data.prices, home.data.products, 'a');
  assert.equal(next.total, 2800);
  assert.deepEqual(
    next.unknown.map((i) => i.name),
    ['Sal'],
  );

  home.cart({ itemName: 'Arroz', cents: 600, quantity: 2, happenedOn: '2026-11-20' });
  next = forecast(home.data.items, home.data.prices, home.data.products, 'a');
  assert.equal(next.inCart, 1200);
  assert.equal(next.remaining, 800);
  assert.equal(next.total, 2000);
});

test('registro inválido é recusado antes de salvar', () => {
  const home = house();
  assert.throws(() => home.note({ cents: 0 }), /Informe o preço/);
  assert.throws(() => home.note({ quantity: '0' }), /quantidade/);
  assert.throws(() => home.note({ itemName: ' ' }), /tipo do item/);
  assert.throws(() => home.note({ marketId: '' }), /mercado/);
  assert.equal(home.data.prices.length, 0);
});

test('linhas de preço e produto vão e voltam do banco', () => {
  const home = house();
  home.note({ product: { brand: 'A', size: '500', sizeUnit: 'g' }, per: 'kg', quantity: '1,25' });
  const price = home.data.prices[0]!;
  const row = toRow('prices', price, 'casa');
  assert.equal(row.unit, 'kg');
  assert.deepEqual(fromRow('prices', { ...row, quantity: '1.250' }), price);
  const product = home.data.products[0]!;
  assert.deepEqual(fromRow('products', { ...toRow('products', product, 'casa'), size: '500.000' }), product);
});

test('busca do código: encontrado, inexistente e sem conexão', async () => {
  const reply = (status: number, body: object) => async () => new Response(JSON.stringify(body), { status });
  let address = '';
  const found = await lookupBarcode('7891000100103', async (url) => {
    address = String(url);
    return reply(200, {
      product: {
        product_name: 'Leite condensado',
        brands: 'Nestlé, Moça',
        product_quantity: 395,
        product_quantity_unit: 'g',
      },
    })();
  });
  assert.deepEqual(found, {
    status: 'found',
    product: { name: 'Leite condensado', brand: 'Nestlé', size: 395, sizeUnit: 'g' },
  });
  assert.match(
    address,
    /^https:\/\/world\.openfoodfacts\.org\/api\/v3\/product\/7891000100103\.json\?fields=/,
  );
  assert.equal((await lookupBarcode('1', reply(404, {}))).status, 'missing');
  assert.equal((await lookupBarcode('1', reply(200, { product: {} }))).status, 'missing');
  assert.equal((await lookupBarcode('1', reply(503, {}))).status, 'unavailable');
  const offline = await lookupBarcode('1', async () => {
    throw new TypeError('Failed to fetch');
  });
  assert.equal(offline.status, 'unavailable');
});

test('o motor do leitor tem a mesma versão pedida pela biblioteca', async () => {
  const app = await import('../../package.json');
  const library = await import('../../node_modules/barcode-detector/package.json');
  assert.equal(app.default.dependencies['zxing-wasm'], library.default.dependencies['zxing-wasm']);
});

test('compra de item que ainda tinha em casa: soma só quando a pessoa confirma', () => {
  const rice = createItem(
    { name: 'Arroz', status: 'acabando', quantity: 2, unit: 'un', expiresOn: '2027-01-05' },
    { id: 'arroz', now: T0 },
  );
  const oil = createItem(
    { name: 'Óleo', quantity: 3, unit: 'un', expiresOn: '2027-03-01' },
    { id: 'oleo', now: T0 },
  );
  const flour = createItem(
    { name: 'Farinha', status: 'acabando', quantity: 500, unit: 'g' },
    { id: 'far', now: T0 },
  );
  const salt = createItem({ name: 'Sal', status: 'falta' }, { id: 'sal', now: T0 });
  const items = [
    rice,
    { ...oil, onList: true, checked: true },
    { ...flour, checked: true },
    { ...salt, checked: true },
  ];
  const cartPrice = (itemId: string, per: 'un' | 'kg', quantity: number) =>
    createPrice(
      {
        itemId,
        itemName: itemId,
        productId: null,
        marketId: 'm',
        cents: 500,
        per,
        quantity,
        kind: 'cart',
        happenedOn: '2026-12-27',
        expiresOn: '2027-12-01',
        purchaseId: null,
      },
      { id: `p-${itemId}`, now: T0 },
    );
  const prices = [cartPrice('arroz', 'un', 1), cartPrice('far', 'kg', 1)];
  assert.deepEqual(
    leftovers(items, prices)
      .map((i) => i.id)
      .sort(),
    ['arroz', 'far', 'oleo'],
  );

  // Sem quantidade comprada e sem validade, não há o que somar: não pergunta.
  assert.deepEqual(leftovers([{ ...oil, expiresOn: null, onList: true, checked: true }], []), []);

  const buy = (keep?: Set<string>) => {
    const done = finishShopping(items, prices, { purchaseId: 'c', today: '2026-12-27', now: T0 + 1, keep });
    return Object.fromEntries(done.items.map((i) => [i.id, [i.quantity, i.unit, i.expiresOn]]));
  };
  const summed = buy(new Set(['arroz', 'oleo', 'far']));
  assert.deepEqual(summed.arroz, [3, 'un', '2027-01-05']);
  assert.deepEqual(summed.oleo, [null, null, '2027-03-01']); // não se sabe quanto veio; a validade fica
  assert.deepEqual(summed.far, [1.5, 'kg', '2027-12-01']); // g com kg
  const replaced = buy();
  assert.deepEqual(replaced.arroz, [1, 'un', '2027-12-01']);
  assert.deepEqual(replaced.oleo, [null, null, null]);
});
