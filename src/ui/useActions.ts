// Ações das telas: aplicam as regras do domínio, salvam e oferecem "Desfazer".
import { useContext, useMemo } from 'react';
import { newId } from '../data/id';
import type { Changes } from '../data/store';
import { guess } from '../domain/catalog';
import { isoDate } from '../domain/dates';
import { createEvent, undoEvent } from '../domain/events';
import { createItem, remove, restore, setStatus, type ItemInput } from '../domain/items';
import { STATUS_NAMES, type Status } from '../domain/sectors';
import { finishShopping } from '../domain/shopping';
import { signItems } from '../domain/credit';
import { COLLECTIONS, type Item, type Stamped, type StockEvent } from '../domain/types';
import { wasteCents } from '../domain/wasteCost';
import { SessionContext } from './session';
import { plural } from './syncText';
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

    /** Salva anotando quem pôs na lista e quem pegou. "Desfazer" salva direto, para voltar os nomes antigos. */
    const save = (changes: Changes) =>
      session.store.save({
        ...changes,
        ...(changes.items && {
          items: signItems(changes.items, (id) => session.store.get('items', id), session.signature),
        }),
      });

    /** Salva registros de qualquer tipo e mostra um aviso com "Desfazer". */
    function apply(changes: Changes, message: string): boolean {
      const before = COLLECTIONS.filter((c) => changes[c]?.length).map((c) => ({
        c,
        records: (changes[c] as Stamped[]).map((r) => ({
          id: r.id,
          old: session.store.get(c, r.id) as Stamped | null,
        })),
      }));
      if (!attempt(() => save(changes))) return false;
      toast(message, {
        label: 'Desfazer',
        run: () =>
          attempt(() => {
            // Volta o que existia e exclui o que foi criado agora.
            const undo = before.map(({ c, records }) => [
              c,
              records.flatMap(({ id, old }) => {
                const current = session.store.get(c, id) as Stamped | null;
                if (!current) return [];
                return [old ? restore(old, current) : remove(current)];
              }),
            ]);
            session.store.save(Object.fromEntries(undo) as Changes);
          }),
      });
      return true;
    }

    /** Salva a mudança e mostra um aviso com "Desfazer". */
    function change(updated: Item[], message: string, event?: StockEvent['kind']): boolean {
      const previous = updated.map((i) => session.store.get('items', i.id));
      const first = previous[0];
      const cents =
        event === 'wasted' && first
          ? wasteCents(
              first,
              session.store.all('prices'),
              session.store.all('products'),
              session.store.all('items'),
            )
          : null;
      const record =
        event && first ? createEvent(first, event, { id: newId(), today: isoDate(), cents }) : null;
      const ok = attempt(() => save({ items: updated, events: record ? [record] : [] }));
      if (!ok) return false;
      if (event) session.track(event === 'used' ? 'usou' : 'estragou');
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
    }

    return {
      apply,
      change,

      /** Muda a situação em casa pelo toque na etiqueta ou no item. */
      setStatus(item: Item, status: Status) {
        if (status === item.status) return;
        const message = `${item.name}: ${STATUS_NAMES[status].toLowerCase()}.`;
        if (change([setStatus(item, status)], message)) session.track('mudou_situacao');
      },

      /** Salva sem aviso, quando o resultado já aparece na tela. */
      record: (changes: Changes) => attempt(() => save(changes)),

      /** Cria com setor e lugar sugeridos pelo nome. */
      quickAdd(name: string, extra: Partial<ItemInput> = {}): Item | null {
        const hint = guess(name);
        let item: Item | null = null;
        attempt(() => {
          const made = createItem(
            { name, ...(hint && { sector: hint.sector, location: hint.location }), ...extra },
            { id: newId() },
          );
          save({ items: [made] });
          item = session.store.get('items', made.id);
        });
        return item;
      },

      save: (items: Item[]) => attempt(() => save({ items })),

      /** Leva para casa o que está no carrinho ou marcado na lista. */
      finish(keep?: Set<string>, expires?: ReadonlyMap<string, string>): boolean {
        const changes = finishShopping(session.store.all('items'), session.store.all('prices'), {
          purchaseId: newId(),
          today: isoDate(),
          keep,
          expires,
        });
        const message = changes.items.length
          ? `${plural(changes.items.length, 'item guardado', 'itens guardados')} em casa.`
          : 'Compra finalizada.';
        const ok = apply(changes, message);
        if (ok) session.track('finalizou');
        return ok;
      },
    };
  }, [session, toast]);
}
