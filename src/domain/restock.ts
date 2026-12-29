// "O café costuma durar 20 dias": sugere repor pelo intervalo entre as compras já feitas.
import { daysBetween } from './dates';
import { alive, isOnList } from './items';
import { pricesFor } from './prices';
import type { Item, Price } from './types';

export interface Restock {
  item: Item;
  /** De quantos em quantos dias costuma ser comprado. */
  every: number;
  /** Dias desde a última compra. */
  since: number;
}

const PURCHASES_MIN = 3;

export function restock(items: Item[], prices: Price[], today: string, limit = 4): Restock[] {
  const bought = prices.filter((p) => p.kind === 'bought');
  if (bought.length < PURCHASES_MIN) return [];
  return alive(items)
    .filter((i) => i.status === 'tem' && !isOnList(i))
    .flatMap((item) => {
      const days = [...new Set(pricesFor(bought, item, items).map((p) => p.happenedOn))].sort();
      if (days.length < PURCHASES_MIN) return [];
      const gaps = days
        .slice(1)
        .map((day, i) => daysBetween(days[i]!, day))
        .sort((a, b) => a - b);
      const every = gaps[Math.floor((gaps.length - 1) / 2)]!;
      const since = daysBetween(days.at(-1)!, today);
      // Muito depois do costume, o hábito mudou: insistir só atrapalharia.
      return since >= every * 0.9 && since <= every * 3 ? [{ item, every, since }] : [];
    })
    .sort((a, b) => b.since / b.every - a.since / a.every)
    .slice(0, limit);
}
