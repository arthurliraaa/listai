// Gasto por mês (compras finalizadas) e os preços que mais mudaram.
import { daysBetween } from './dates';
import { percentChange } from './money';
import { pricedTypes, pricesFor, purchases, series } from './prices';
import type { Item, Price } from './types';

const monthBefore = (today: string, back: number) => {
  const date = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - back, 1));
  return date.toISOString().slice(0, 7);
};

/** Os últimos meses, do mais antigo para o atual. Meses sem compra entram com zero. */
export function monthlySpending(prices: Price[], today: string, count = 6) {
  const all = purchases(prices);
  return Array.from({ length: count }, (_, i) => {
    const month = monthBefore(today, count - 1 - i);
    const own = all.filter((p) => p.happenedOn.startsWith(month));
    return { month, cents: own.reduce((total, p) => total + p.total, 0), purchases: own };
  });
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
