// Guarda os dados no aparelho (funciona sem internet) e lembra o que ainda falta enviar ao servidor.
import { DEFAULT_ALERT_DAYS } from '../domain/items';
import { acknowledge, merge, type ById, type Pending } from '../domain/sync';
import { COLLECTIONS, type CollectionName, type Collections, type Stamped } from '../domain/types';

/** localStorage no app; um objeto em memória nos testes. */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type Source = 'local' | 'remote' | 'sent';
export type Changes = { [C in CollectionName]?: Collections[C][] };

type State = { [C in CollectionName]: ById<Collections[C]> } & {
  pending: Record<CollectionName, Pending>;
};

const blank = <T>() => Object.fromEntries(COLLECTIONS.map((c) => [c, {}])) as Record<CollectionName, T>;
const empty = () => ({ ...blank(), pending: blank<Pending>() }) as State;

export type Store = ReturnType<typeof createStore>;

export function createStore({ storage, key }: { storage: KeyValue; key: string }) {
  const listeners = new Set<(source: Source) => void>();
  let state = load();

  function load(): State {
    const raw = storage.getItem(key);
    if (!raw) return empty();
    try {
      const data = JSON.parse(raw) as Partial<State>;
      const base = empty();
      const out: State = { ...base, ...data, pending: { ...base.pending, ...data.pending } };
      // Itens salvos por versões anteriores recebem o valor padrão dos campos novos.
      for (const item of Object.values(out.items)) {
        if (item.alertDays === undefined) item.alertDays = DEFAULT_ALERT_DAYS;
        if (item.listNote === undefined) item.listNote = null;
        item.minQuantity ??= null;
        item.minUnit ??= null;
        item.addedBy ??= null;
        item.pickedBy ??= null;
      }
      for (const event of Object.values(out.events)) event.cents ??= null;
      for (const market of Object.values(out.markets)) market.sectorOrder ??= null;
      return out;
    } catch {
      // Não descarta em silêncio: guarda uma cópia para recuperar depois.
      storage.setItem(`${key}.corrompido`, raw);
      return empty();
    }
  }

  function commit(next: State, source: Source) {
    storage.setItem(key, JSON.stringify(next)); // se faltar espaço, o erro sobe e nada muda na memória
    state = next;
    for (const fn of listeners) fn(source);
  }

  const records = <C extends CollectionName>(c: C) => state[c] as unknown as ById<Collections[C]>;

  return {
    key,
    all: <C extends CollectionName>(c: C): Collections[C][] => Object.values(records(c)),
    get: <C extends CollectionName>(c: C, id: string): Collections[C] | null => records(c)[id] ?? null,
    save(changes: Changes) {
      const next: State = { ...state, pending: { ...state.pending } };
      for (const c of COLLECTIONS) {
        const list: Stamped[] | undefined = changes[c];
        if (!list?.length) continue;
        const map: ById<Stamped> = { ...next[c] };
        const queue: Pending = { ...next.pending[c] };
        for (const r of list) {
          map[r.id] = r;
          queue[r.id] = true;
        }
        Object.assign(next, { [c]: map });
        next.pending[c] = queue;
      }
      commit(next, 'local');
    },
    pending: <C extends CollectionName>(c: C): Collections[C][] =>
      Object.keys(state.pending[c]).flatMap((id) => records(c)[id] ?? []),
    pendingCount: () => COLLECTIONS.reduce((n, c) => n + Object.keys(state.pending[c]).length, 0),
    acknowledge<C extends CollectionName>(c: C, sent: Collections[C][]) {
      const queue = acknowledge<Stamped>(records(c), state.pending[c], sent);
      commit({ ...state, pending: { ...state.pending, [c]: queue } }, 'sent');
    },
    applyRemote<C extends CollectionName>(c: C, remote: Collections[C][]) {
      const result = merge<Stamped>(records(c), state.pending[c], remote);
      const same =
        JSON.stringify(result.records) === JSON.stringify(state[c]) &&
        Object.keys(result.pending).length === Object.keys(state.pending[c]).length;
      if (same) return;
      commit({ ...state, [c]: result.records, pending: { ...state.pending, [c]: result.pending } }, 'remote');
    },
    subscribe(fn: (source: Source) => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    /** Outra aba mudou os dados. */
    reload() {
      state = load();
      for (const fn of listeners) fn('remote');
    },
    destroy() {
      storage.removeItem(key);
      state = empty();
    },
  };
}
