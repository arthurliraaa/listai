// Registro do que foi usado ou jogado fora, para acompanhar o desperdício.
import { stamp } from './items';
import type { Item, StockEvent } from './types';

export function createEvent(
  item: Item,
  kind: StockEvent['kind'],
  { id, today, now = Date.now() }: { id: string; today: string; now?: number },
): StockEvent {
  return {
    id,
    itemId: item.id,
    itemName: item.name,
    kind,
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
  return {
    used: list.filter((e) => e.kind === 'used').length,
    wasted: list.filter((e) => e.kind === 'wasted').length,
  };
}
