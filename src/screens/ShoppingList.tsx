import { ChevronDown, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { Link } from 'react-router';
import { newId } from '../data/id';
import { artFor } from '../domain/catalog';
import { isoDate } from '../domain/dates';
import { alive, formatQuantity, groupBySector, isOnList, toggleOnList } from '../domain/items';
import { LIST_TEXT_MAX, addEntries, parseList, type ListEntry } from '../domain/listInput';
import { formatMoney } from '../domain/money';
import { cartOf, sumTotal } from '../domain/prices';
import { restock } from '../domain/restock';
import { SECTOR_NAMES, STATUS_NAMES } from '../domain/sectors';
import { listText } from '../domain/share';
import { setInCart } from '../domain/shopping';
import { suggest } from '../domain/suggest';
import type { Item } from '../domain/types';
import { FinishButton } from '../ui/FinishButton';
import { Art } from '../ui/Art';
import { ForecastCard, useForecast } from '../ui/ForecastCard';
import { Heading, Screen } from '../ui/layout';
import { ListTabs } from '../ui/ListTabs';
import { useMarkets } from '../ui/market';
import { MarketCompare } from '../ui/MarketCompare';
import { MarketSelect, NewMarketForm } from '../ui/MarketPicker';
import { Chip, EmptyState, STATUS_TONE, Tag, itemPath } from '../ui/parts';
import { useSession } from '../ui/session';
import { plural } from '../ui/syncText';
import { styles } from '../ui/styles';
import { useToast } from '../ui/toastContext';
import { useActions } from '../ui/useActions';
import { useWakeLock } from '../ui/useWakeLock';

/** Tempo para ver a marca antes de a linha ir para "No carrinho". */
const LEAVING_MS = 450;

/** Itens marcados agora há pouco, que ainda não mudaram de grupo. */
function useLeaving() {
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Set<number>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);
  function leave(id: string) {
    setLeaving((old) => new Set(old).add(id));
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setLeaving((old) => new Set([...old].filter((other) => other !== id)));
    }, LEAVING_MS);
    timers.current.add(timer);
  }
  return { leaving, leave };
}

const entryText = ({ name, note }: ListEntry) => (note ? `${name} (${note})` : name);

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
  const { leaving, leave } = useLeaving();
  const [showCart, setShowCart] = useState(false);
  const pending = list.filter((i) => !i.checked || leaving.has(i.id));
  const moved = checked.filter((i) => !leaving.has(i.id));
  // Já no mercado: a tela fica só com o que ajuda a comprar.
  const shopping = moved.length > 0;

  useWakeLock(checked.length > 0);
  const entries = parseList(draft);
  const suggestions = entries.length > 1 ? [] : suggest(items, prices, entries[0]?.name ?? draft, 4);
  const due = draft.trim() || shopping ? [] : restock(items, prices, isoDate());

  function share() {
    session.track('compartilhou');
    const text = listText(session.store.all('items'), current?.sectorOrder);
    // Onde não há o menu de compartilhar do celular, abre o WhatsApp direto.
    if (navigator.share) void navigator.share({ text }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }

  function add(event: FormEvent) {
    event.preventDefault();
    if (draft.trim() && !entries.length) toast('Escreva o nome do item, como "arroz" ou "2 kg de arroz".');
    else if (addAll(entries)) setDraft('');
  }

  /** Uma lista copiada de uma conversa entra inteira, uma linha por item. */
  function paste(event: ClipboardEvent) {
    const text = event.clipboardData.getData('text');
    if (!/\n/.test(text.trim())) return;
    event.preventDefault();
    const found = parseList(text);
    if (found.length) addAll(found);
    else toast('Não encontrei itens nesse texto.');
  }

  function addAll(found: ListEntry[]): boolean {
    if (!found.length) return false;
    const { items: changed, already } = addEntries(session.store.all('items'), found, { newId });
    const repeated = already.length
      ? `${already.join(', ')} já ${already.length > 1 ? 'estavam' : 'estava'} na lista.`
      : '';
    if (!changed.length) {
      toast(repeated);
      return found.length > 1;
    }
    const ok =
      found.length > 1
        ? actions.apply(
            { items: changed },
            `${plural(changed.length, 'item', 'itens')} na lista. ${repeated}`.trim(),
          )
        : actions.save(changed);
    if (ok) session.track(found.length > 1 ? 'colou_lista' : 'adicionou');
    return ok;
  }

  function check(item: Item, value: boolean) {
    if (value) leave(item.id);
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
            item.status === 'tem' && 'adicionado à lista',
            item.minQuantity !== null && `ter sempre ${formatQuantity(item.minQuantity, item.minUnit)}`,
            market && nameOf(market),
          ]
    )
      .filter(Boolean)
      .join(' · ');
    // Só interessa quando há mais alguém na casa.
    const credit = !session.signature
      ? null
      : item.checked
        ? item.pickedBy && `${item.pickedBy} pegou`
        : item.addedBy && `Pedido por ${item.addedBy}`;
    return (
      <li
        key={item.id}
        data-testid="list-row"
        className={`border-line flex min-h-14.5 items-center gap-1 border-b last:border-b-0 ${leaving.has(item.id) ? 'leaving' : 'arrive'}`}
      >
        <label className="-ml-2.5 flex h-13 w-11 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            aria-label={`No carrinho: ${item.name}`}
            className="check size-6"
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
            {detail && <span className="text-muted text-sm">{detail}</span>}
            {credit && (
              <span className="text-sage-ink text-sm font-bold" data-testid="credit">
                {credit}
              </span>
            )}
            {!item.listNote && item.status !== 'tem' && (
              <span className="self-start">
                <Tag tone={STATUS_TONE[item.status]}>{STATUS_NAMES[item.status]}</Tag>
              </span>
            )}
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
      wide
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
          <div className="flex flex-col px-5.5 pt-1.5 pb-1 lg:pb-6 lg:pl-[calc(24rem+1.75rem+1.375rem)]">
            <FinishButton label={`Finalizar compra (${checked.length})`} />
          </div>
        )
      }
    >
      <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-[24rem_1fr] lg:items-start lg:gap-7">
        <div className="flex min-w-0 flex-col gap-3.5 lg:sticky lg:top-0">
          {!shopping && <ListTabs current="daily" />}
          {adding && <NewMarketForm onDone={() => setAdding(false)} />}
          {list.length > 0 && (
            <ForecastCard compact={shopping}>
              <Link
                to="/mercado"
                className="bg-on-fill text-fill flex h-12 shrink-0 items-center rounded-full px-5 text-sm font-extrabold"
              >
                {shopping ? 'Ler código' : 'Ir às compras'}
              </Link>
            </ForecastCard>
          )}
          {!shopping && <MarketCompare />}
          <form className="flex gap-2.5" onSubmit={add}>
            <input
              className={styles.input}
              maxLength={LIST_TEXT_MAX}
              onPaste={paste}
              autoComplete="off"
              aria-label="Adicionar à lista"
              placeholder="Ex.: 2 kg de arroz, leite"
              enterKeyHint="done"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" aria-label="Adicionar" className={styles.roundPrimary}>
              <Plus aria-hidden />
            </button>
          </form>
          <div aria-live="polite" className="empty:hidden">
            {(entries.length > 1 || entries[0]?.note) && (
              <p
                className="bg-sage text-sage-ink rounded-2xl px-4 py-2.5 text-sm wrap-anywhere"
                data-testid="preview"
              >
                <strong>Vai entrar:</strong> {entries.map(entryText).join(', ')}
              </p>
            )}
          </div>
          {due.length > 0 && (
            <div role="group" aria-label="Hora de repor?" className="flex flex-col gap-2">
              <h2 className="text-muted text-base! font-semibold">Hora de repor?</h2>
              <div className="flex flex-wrap gap-2">
                {due.map(({ item, every }) => (
                  <Chip
                    key={item.id}
                    onClick={() => {
                      if (actions.change([toggleOnList(item, true)], `${item.name} entrou na lista.`))
                        session.track('reposicao');
                    }}
                  >
                    {item.name} · {every === 1 ? 'todo dia' : `a cada ${every} dias`}
                  </Chip>
                ))}
              </div>
            </div>
          )}
          {suggestions.length > 0 && (
            <div role="group" aria-label="Sugestões" className="flex flex-wrap gap-2">
              {suggestions.map((name) => (
                <Chip
                  key={name}
                  onClick={() => addAll([{ name, note: entries[0]?.note ?? null }]) && setDraft('')}
                >
                  {name}
                </Chip>
              ))}
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
          {list.length ? (
            groupBySector(pending, current?.sectorOrder).map((group) => (
              <section key={group.sector}>
                <h2 className="text-muted text-base! font-semibold">{SECTOR_NAMES[group.sector]}</h2>
                <ul>{group.items.map(row)}</ul>
              </section>
            ))
          ) : (
            <EmptyState
              title="Nada para comprar"
              text="O que estiver acabando ou faltando aparece aqui. Você também pode adicionar pelo campo acima."
            />
          )}
          {list.length > 0 && !pending.length && (
            <p className="text-muted">Tudo da lista já está no carrinho.</p>
          )}
          {moved.length > 0 && (
            <section>
              <button
                type="button"
                aria-expanded={showCart}
                className="text-muted flex min-h-11 w-full items-center justify-between text-base font-semibold"
                onClick={() => setShowCart(!showCart)}
              >
                No carrinho ({moved.length})
                <ChevronDown
                  aria-hidden
                  size={20}
                  className={`motion-safe:transition-transform ${showCart ? 'rotate-180' : ''}`}
                />
              </button>
              {showCart && (
                <ul>{groupBySector(moved, current?.sectorOrder).flatMap((group) => group.items.map(row))}</ul>
              )}
            </section>
          )}
          {list.length > checked.length && (
            <button type="button" className={styles.text} onClick={share}>
              Compartilhar lista
            </button>
          )}
        </div>
      </div>
    </Screen>
  );
}
