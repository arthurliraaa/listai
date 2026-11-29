// Mercado em que a pessoa está comprando agora. A escolha vale só para este aparelho.
import { useSyncExternalStore } from 'react';
import { latestFirst, livePrices } from '../domain/prices';
import type { Market } from '../domain/types';
import { useSession } from './session';

const KEY = 'feira.mercado';
const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const read = () => localStorage.getItem(KEY);

export function selectMarket(id: string) {
  localStorage.setItem(KEY, id);
  for (const fn of listeners) fn();
}

export function useMarkets() {
  const session = useSession();
  const chosen = useSyncExternalStore(subscribe, read);
  const all = session.store.all('markets');
  const markets: Market[] = all
    .filter((m) => !m.deletedAt)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const find = (id: string | null | undefined) => markets.find((m) => m.id === id);
  // Sem escolha salva, vale o mercado do último preço registrado.
  const recent = livePrices(session.store.all('prices')).sort(latestFirst)[0]?.marketId;
  const current = find(chosen) ?? find(recent) ?? markets[0] ?? null;
  /** Nome inclusive de mercado excluído, para o histórico. */
  const nameOf = (id: string) => all.find((m) => m.id === id)?.name ?? 'Mercado excluído';
  return { markets, current, nameOf };
}
