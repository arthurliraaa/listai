import { Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { artFor } from '../domain/catalog';
import {
  NAME_MAX,
  alive,
  findByName,
  finishPurchase,
  formatQuantity,
  groupBySector,
  isOnList,
  setChecked,
  toggleOnList,
} from '../domain/items';
import { SECTOR_NAMES, STATUS_NAMES } from '../domain/sectors';
import type { Item } from '../domain/types';
import { Art } from '../ui/Art';
import { Heading, Screen } from '../ui/layout';
import { EmptyState, itemPath } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';
import { plural } from '../ui/syncText';
import { useToast } from '../ui/toastContext';
import { useActions } from '../ui/useActions';

export function ShoppingList() {
  const session = useSession();
  const actions = useActions();
  const toast = useToast();
  const [draft, setDraft] = useState('');
  const items = session.store.all('items');
  const list = alive(items).filter(isOnList);
  const checked = list.filter((i) => i.checked);

  function add(event: FormEvent) {
    event.preventDefault();
    const name = draft.trim();
    if (!name) return;
    const existing = findByName(session.store.all('items'), name);
    if (existing && isOnList(existing)) {
      toast(`${existing.name} já está na lista.`);
      return;
    }
    const ok = existing
      ? actions.save([toggleOnList(existing, true)])
      : actions.quickAdd(name, { status: 'falta' });
    if (ok) setDraft('');
  }

  function finish() {
    const changed = finishPurchase(session.store.all('items'));
    actions.change(changed, `${plural(changed.length, 'item guardado', 'itens guardados')} em casa.`);
  }

  const row = (item: Item) => {
    const detail = [
      formatQuantity(item.quantity, item.unit),
      item.brand,
      item.status === 'tem' ? 'adicionado à lista' : STATUS_NAMES[item.status].toLowerCase(),
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <li
        key={item.id}
        data-testid="list-row"
        className="border-line flex min-h-14.5 items-center gap-1 border-b last:border-b-0"
      >
        <label className="-ml-2.5 flex h-13 w-11 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            aria-label={`No carrinho: ${item.name}`}
            className="size-6 accent-[#5e7f58]"
            checked={item.checked}
            onChange={(e) => actions.save([setChecked(item, e.target.checked)])}
          />
        </label>
        <Link to={itemPath(item)} className="flex min-h-13 min-w-0 flex-1 items-center gap-3">
          <span className={item.checked ? 'opacity-45' : ''}>
            <Art name={artFor(item)} size={38} />
          </span>
          <span className="flex min-w-0 flex-col wrap-anywhere">
            <strong className={item.checked ? 'text-muted line-through' : ''}>{item.name}</strong>
            <span className="text-muted text-[13px]">{detail}</span>
          </span>
        </Link>
        {item.status === 'tem' && (
          <button
            type="button"
            aria-label={`Tirar ${item.name} da lista`}
            className="text-muted flex size-11 shrink-0 items-center justify-center"
            onClick={() => actions.change([toggleOnList(item, false)], `${item.name} saiu da lista.`)}
          >
            <X aria-hidden size={18} />
          </button>
        )}
      </li>
    );
  };

  return (
    <Screen
      title="Lista"
      nav
      header={
        <Heading
          title="Lista"
          subtitle={list.length ? `${checked.length} de ${list.length} no carrinho` : null}
        />
      }
      footer={
        checked.length > 0 && (
          <div className="flex flex-col px-5.5 pt-1.5 pb-1">
            <button type="button" className={styles.primary} onClick={finish}>
              Finalizar compra ({checked.length})
            </button>
          </div>
        )
      }
    >
      <form className="flex gap-2.5" onSubmit={add}>
        <input
          className={styles.input}
          maxLength={NAME_MAX}
          autoComplete="off"
          aria-label="Adicionar à lista"
          placeholder="Adicionar à lista"
          enterKeyHint="done"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" aria-label="Adicionar" className={styles.roundPrimary}>
          <Plus aria-hidden />
        </button>
      </form>
      {list.length ? (
        groupBySector(list).map((group) => (
          <section key={group.sector}>
            <h2 className="text-muted text-[15px]! font-semibold">{SECTOR_NAMES[group.sector]}</h2>
            <ul>{group.items.map(row)}</ul>
          </section>
        ))
      ) : (
        <EmptyState
          title="Nada para comprar"
          text="O que estiver acabando ou faltando aparece aqui. Você também pode adicionar pelo campo acima."
        />
      )}
    </Screen>
  );
}
