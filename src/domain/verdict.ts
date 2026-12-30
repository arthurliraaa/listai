// "Preço bom": compara o preço de agora com os registrados nos últimos meses.
import { daysBetween } from './dates';
import { percentChange } from './money';
import { byId, livePrices, productOf, unitPrice, type UnitPrice } from './prices';
import type { Price, Product } from './types';

const DAYS = 183;
/** Com menos registros que isso não dá para saber o que é normal. */
const ENOUGH = 3;
/** Diferença, em porcentagem, que vale um aviso. */
const NOTICEABLE = 10;

export type Verdict =
  { kind: 'lowest'; count: number } | { kind: 'above' | 'below'; percent: number; count: number };

const median = (sorted: number[]) => {
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2;
};

/** `own`: os preços do mesmo tipo de item. Com registros suficientes do mesmo produto, valem só eles. */
export function priceVerdict(
  own: Price[],
  products: Product[],
  now: UnitPrice,
  productId: string | null,
  today: string,
): Verdict | null {
  const map = byId(products);
  const recent = livePrices(own).filter(
    (p) =>
      p.kind !== 'cart' &&
      daysBetween(p.happenedOn, today) <= DAYS &&
      unitPrice(p, productOf(p, map)).base === now.base,
  );
  const same = productId ? recent.filter((p) => p.productId === productId) : [];
  const used = same.length >= ENOUGH ? same : recent;
  if (used.length < ENOUGH) return null;
  const values = used.map((p) => unitPrice(p, productOf(p, map)).cents).sort((a, b) => a - b);
  const count = used.length;
  if (now.cents < values[0]!) return { kind: 'lowest', count };
  const percent = Math.round(percentChange(now.cents, median(values)) ?? 0);
  if (Math.abs(percent) < NOTICEABLE) return null;
  return { kind: percent > 0 ? 'above' : 'below', percent: Math.abs(percent), count };
}
