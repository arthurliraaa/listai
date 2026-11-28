// Ações das telas: aplicam as regras do domínio, salvam e oferecem "Desfazer".
import { useContext, useMemo } from 'react';
import { newId } from '../data/id';
import { guess } from '../domain/catalog';
import { isoDate } from '../domain/dates';
import { createEvent, undoEvent } from '../domain/events';
import { createItem, restore, type ItemInput } from '../domain/items';
import type { Item, StockEvent } from '../domain/types';
import { SessionContext } from './session';
import { useToast } from './toastContext';

export function useActions() {
  const session = useContext(SessionContext)!;
  const toast = useToast();

  return useMemo(() => {
    function attempt(fn: () => void): boolean {
      try {
        fn();
        return true;
      } catch (error) {
        const e = error as Error;
        toast(e.name === 'QuotaExceededError' ? 'O aparelho está sem espaço para salvar.' : e.message);
        return false;
      }
    }

    return {
      /** Cria com setor e lugar sugeridos pelo nome. */
      quickAdd(name: string, extra: Partial<ItemInput> = {}): Item | null {
        const hint = guess(name);
        let item: Item | null = null;
        attempt(() => {
          const made = createItem(
            { name, ...(hint && { sector: hint.sector, location: hint.location }), ...extra },
            { id: newId() },
          );
          session.store.save({ items: [made] });
          item = made;
        });
        return item;
      },

      save: (items: Item[]) => attempt(() => session.store.save({ items })),

      /** Salva a mudança e mostra um aviso com "Desfazer". */
      change(updated: Item[], message: string, event?: StockEvent['kind']): boolean {
        const previous = updated.map((i) => session.store.get('items', i.id));
        const first = previous[0];
        const record = event && first ? createEvent(first, event, { id: newId(), today: isoDate() }) : null;
        const ok = attempt(() => session.store.save({ items: updated, events: record ? [record] : [] }));
        if (!ok) return false;
        toast(message, {
          label: 'Desfazer',
          run: () =>
            attempt(() => {
              const items = previous.flatMap((p) => {
                const current = p && session.store.get('items', p.id);
                return p && current ? [restore(p, current)] : [];
              });
              const saved = record && session.store.get('events', record.id);
              session.store.save({ items, events: saved ? [undoEvent(saved)] : [] });
            }),
        });
        return true;
      },
    };
  }, [session, toast]);
}
