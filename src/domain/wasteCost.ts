// Quanto vale, em dinheiro, o que estragou. É uma estimativa pelo último preço registrado.
import { byId, lineTotal, pricesFor, productOf, reference, usualQuantity } from './prices';
import type { Item, Price, Product, StockEvent } from './types';

const SMALL: Record<string, number> = { g: 0.001, kg: 1, ml: 0.001, L: 1 };
const isWeight = (unit: string) => unit === 'g' || unit === 'kg';
const isMeasure = (unit: string) => unit in SMALL;

/** null: não há preço registrado. Sem quantidade em casa, conta uma unidade (ou o peso que se costuma levar). */
export function wasteCents(item: Item, prices: Price[], products: Product[], items: Item[]): number | null {
  const map = byId(products);
  const own = pricesFor(prices, item, items);
  const price = reference(own, { brand: item.brand, products: map });
  if (!price) return null;
  const { quantity, unit } = item;
  const total = (amount: number) => lineTotal({ cents: price.cents, quantity: amount });

  if (price.per === 'kg')
    return total(
      quantity !== null && unit && isWeight(unit) ? quantity * SMALL[unit]! : usualQuantity(own, 'kg'),
    );

  if (quantity === null) return total(1);
  if (!unit || !isMeasure(unit)) return total(quantity);
  // Medido em g ou ml: que parte da embalagem comprada é isso.
  const product = productOf(price, map);
  if (!product?.size || !product.sizeUnit || isWeight(product.sizeUnit) !== isWeight(unit)) return total(1);
  return total((quantity * SMALL[unit]!) / (product.size * SMALL[product.sizeUnit]!));
}

/** Registros antigos não guardaram o valor: estima uma unidade pelo preço conhecido hoje. */
export function withCents(events: StockEvent[], prices: Price[], products: Product[], items: Item[]) {
  const known = byId(items);
  return events.map((e) => {
    if (e.kind !== 'wasted' || e.cents !== null) return e;
    const item = known.get(e.itemId);
    const target = { ...item, id: e.itemId, name: e.itemName, quantity: null, unit: null } as Item;
    return { ...e, cents: wasteCents(target, prices, products, items) };
  });
}
