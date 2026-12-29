// Conta o uso das ferramentas no aparelho e envia a soma de vez em quando. Falhar aqui nunca atrapalha o app.
import { daysBetween, isoDate } from '../domain/dates';
import type { EventId } from '../domain/usage';
import type { KeyValue } from './store';

const KEY = 'feira.uso';
const KEEP_DAYS = 30;

export interface UsageCount {
  day: string;
  event: string;
  count: number;
}

export function createUsage({
  storage,
  send,
  today = isoDate,
}: {
  storage: KeyValue;
  send: (events: UsageCount[]) => Promise<void>;
  today?: () => string;
}) {
  let sending: Promise<void> | null = null;

  function read(): Record<string, number> {
    try {
      return (JSON.parse(storage.getItem(KEY) ?? '{}') as Record<string, number> | null) ?? {};
    } catch {
      return {};
    }
  }
  function write(counts: Record<string, number>) {
    try {
      if (Object.keys(counts).length) storage.setItem(KEY, JSON.stringify(counts));
      else storage.removeItem(KEY);
    } catch {
      // Aparelho sem espaço: a contagem é o que menos importa.
    }
  }

  async function sendAll() {
    const counts = Object.fromEntries(
      Object.entries(read()).filter(([key]) => daysBetween(key.split('|')[0]!, today()) <= KEEP_DAYS),
    );
    const events = Object.entries(counts).map(([key, count]) => {
      const [day, event] = key.split('|') as [string, string];
      return { day, event, count };
    });
    if (!events.length) return write({});
    try {
      await send(events);
      // O que foi contado durante o envio continua guardado.
      const now = read();
      for (const [key, count] of Object.entries(counts)) {
        if ((now[key] ?? 0) > count) now[key]! -= count;
        else delete now[key];
      }
      write(now);
    } catch {
      // Sem internet ou servidor sem a função: tenta na próxima.
    }
  }

  return {
    track(event: EventId) {
      const counts = read();
      const key = `${today()}|${event}`;
      counts[key] = (counts[key] ?? 0) + 1;
      write(counts);
    },
    /** Quem pede durante um envio espera por ele. */
    flush: () => (sending ??= sendAll().finally(() => (sending = null))),
    clear: () => storage.removeItem(KEY),
  };
}
