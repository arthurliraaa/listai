// Registro do que foi usado ou jogado fora, para acompanhar o desperdício.
import { normalize } from './catalog';
import { monthBefore } from './dates';
import { stamp } from './items';
import type { Item, StockEvent } from './types';

export function createEvent(
  item: Item,
  kind: StockEvent['kind'],
  {
    id,
    today,
    now = Date.now(),
    cents = null,
  }: { id: string; today: string; now?: number; cents?: number | null },
): StockEvent {
  return {
    id,
    itemId: item.id,
    itemName: item.name,
    kind,
    cents,
    happenedOn: today,
    changedAt: stamp(null, now),
    deletedAt: null,
  };
}

export const undoEvent = (event: StockEvent, now = Date.now()): StockEvent => ({
  ...event,
  deletedAt: new Date(now).toISOString(),
  changedAt: stamp(event.changedAt, now),
});

export function monthSummary(events: StockEvent[], today: string) {
  const month = today.slice(0, 7);
  const list = events.filter((e) => !e.deletedAt && e.happenedOn.startsWith(month));
  const wasted = list.filter((e) => e.kind === 'wasted');
  return {
    used: list.length - wasted.length,
    wasted: wasted.length,
    /** Valor estimado do que estragou; `unpriced` são os registros sem preço, que ficam de fora. */
    cents: wasted.reduce((total, e) => total + (e.cents ?? 0), 0),
    unpriced: wasted.filter((e) => e.cents === null).length,
  };
}

/** Desperdício dos últimos meses (do mais antigo para o atual), o que mais estraga e os registros recentes. */
export function wasteReport(events: StockEvent[], today: string, count = 6) {
  const months = Array.from({ length: count }, (_, i) => {
    const month = monthBefore(today, count - 1 - i);
    return { month, ...monthSummary(events, month) };
  });
  const recent = events
    .filter((e) => !e.deletedAt && e.kind === 'wasted' && e.happenedOn.slice(0, 7) >= months[0]!.month)
    .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn) || b.changedAt.localeCompare(a.changedAt));
  const names = new Map<string, { name: string; times: number }>();
  for (const e of recent) {
    const key = normalize(e.itemName);
    const found = names.get(key);
    if (found) found.times++;
    else names.set(key, { name: e.itemName, times: 1 });
  }
  const top = [...names.values()].sort((a, b) => b.times - a.times || a.name.localeCompare(b.name, 'pt-BR'));
  return { months, recent, top: top.slice(0, 5) };
}
