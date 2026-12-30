// Gasto por mês (compras finalizadas) e os preços que mais mudaram.
import { guess } from './catalog';
import { daysBetween, monthBefore } from './dates';
import { percentChange } from './money';
import { byId, lineTotal, livePrices, pricedTypes, pricesFor, productOf, purchases, series } from './prices';
import type { SectorId } from './sectors';
import type { Item, Price, Product } from './types';

/** Os últimos meses, do mais antigo para o atual. Meses sem compra entram com zero. */
export function monthlySpending(prices: Price[], today: string, count = 6) {
  const all = purchases(prices);
  return Array.from({ length: count }, (_, i) => {
    const month = monthBefore(today, count - 1 - i);
    const own = all.filter((p) => p.happenedOn.startsWith(month));
    return { month, cents: own.reduce((total, p) => total + p.total, 0), purchases: own };
  });
}

/** Quanto de cada setor há nas compras pedidas, do maior para o menor. */
export function spendingBySector(prices: Price[], items: Item[], products: Product[], purchaseIds: string[]) {
  const wanted = new Set(purchaseIds);
  const known = byId(items);
  const map = byId(products);
  const totals = new Map<SectorId, number>();
  for (const p of livePrices(prices)) {
    if (p.kind !== 'bought' || !p.purchaseId || !wanted.has(p.purchaseId)) continue;
    const sector =
      (p.itemId && known.get(p.itemId)?.sector) ||
      productOf(p, map)?.sector ||
      guess(p.itemName)?.sector ||
      'mercearia';
    totals.set(sector, (totals.get(sector) ?? 0) + lineTotal(p));
  }
  return [...totals].map(([sector, cents]) => ({ sector, cents })).sort((a, b) => b.cents - a.cents);
}

/** Mudança mais antiga que isso já não é novidade. */
const RECENT_DAYS = 90;

/** Último preço contra o anterior de outro dia, do mesmo produto no mesmo mercado. */
export function priceChanges(prices: Price[], items: Item[], today: string, limit = 5) {
  return pricedTypes(prices, items)
    .flatMap(({ target }) => {
      const latest = series(pricesFor(prices, target, items))[0]?.prices ?? [];
      const now = latest.at(-1);
      if (!now || daysBetween(now.happenedOn, today) > RECENT_DAYS) return [];
      const before = latest.findLast((p) => p.happenedOn < now.happenedOn);
      if (!before) return [];
      const percent = percentChange(now.cents, before.cents);
      return percent ? [{ name: target.name, before, now, percent }] : [];
    })
    .sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent))
    .slice(0, limit);
}
