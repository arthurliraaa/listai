import { Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { artFor } from '../domain/catalog';
import {
  NAME_MAX,
  alive,
  findByName,
  formatQuantity,
  groupBySector,
  isOnList,
  toggleOnList,
} from '../domain/items';
import { formatMoney } from '../domain/money';
import { cartOf, sumTotal } from '../domain/prices';
import { SECTOR_NAMES, STATUS_NAMES } from '../domain/sectors';
import { setInCart } from '../domain/shopping';
import type { Item } from '../domain/types';
import { Art } from '../ui/Art';
import { ForecastCard, useForecast } from '../ui/ForecastCard';
import { Heading, Screen } from '../ui/layout';
import { ListTabs } from '../ui/ListTabs';
import { useMarkets } from '../ui/market';
import { MarketSelect, NewMarketForm } from '../ui/MarketPicker';
import { EmptyState, itemPath } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';
import { useToast } from '../ui/toastContext';
import { useActions } from '../ui/useActions';

export function ShoppingList() {
  const session = useSession();
  const actions = useActions();
  const toast = useToast();
  const { markets, current, nameOf } = useMarkets();
  const { estimates } = useForecast();
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const items = session.store.all('items');
  const prices = session.store.all('prices');
  const cart = cartOf(prices);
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

  function check(item: Item, value: boolean) {
    const changes = setInCart(item, value, session.store.all('prices'));
    // Desmarcar um item com preço no carrinho pode ser desfeito.
    if (changes.prices?.length) actions.apply(changes, `${item.name} saiu do carrinho.`);
    else actions.save(changes.items ?? []);
  }

  const row = (item: Item) => {
    const own = cart.filter((p) => p.itemId === item.id);
    const estimated = estimates.get(item.id);
    const market = own[0]?.marketId ?? estimated?.price.marketId;
    // Com a anotação de uma receita, o que interessa é quanto comprar, não o que sobrou em casa.
    const detail = (
      item.listNote
        ? [item.brand, item.listNote, market && nameOf(market)]
        : [
            formatQuantity(item.quantity, item.unit),
            item.brand,
            item.status === 'tem' ? 'adicionado à lista' : STATUS_NAMES[item.status].toLowerCase(),
            market && nameOf(market),
          ]
    )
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
            onChange={(e) => check(item, e.target.checked)}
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
        {own.length > 0 ? (
          <strong className="shrink-0 text-sm">{formatMoney(sumTotal(own))}</strong>
        ) : (
          estimated && (
            <span className="text-muted shrink-0 text-sm" title="Estimativa pelo preço anterior">
              <span className="sr-only">estimado </span>≈ {formatMoney(estimated.cents)}
            </span>
          )
        )}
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
        <>
          <Heading
            title="Lista"
            subtitle={list.length ? `${checked.length} de ${list.length} no carrinho` : null}
          />
          {current && <MarketSelect markets={markets} current={current} onNew={() => setAdding(true)} />}
        </>
      }
      footer={
        checked.length > 0 && (
          <div className="flex flex-col px-5.5 pt-1.5 pb-1">
            <button type="button" className={styles.primary} onClick={() => actions.finish()}>
              Finalizar compra ({checked.length})
            </button>
          </div>
        )
      }
    >
      <ListTabs current="daily" />
      {adding && <NewMarketForm onDone={() => setAdding(false)} />}
      {list.length > 0 && (
        <ForecastCard>
          <Link
            to="/mercado"
            className="bg-on-fill text-fill flex h-12 shrink-0 items-center rounded-full px-5 text-sm font-extrabold"
          >
            Comprar
          </Link>
        </ForecastCard>
      )}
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
