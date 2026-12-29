// Histórico de preços: por tipo, com o gráfico de cada produto em cada mercado e a comparação.
import { X } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { artFor, guess, normalize } from '../../domain/catalog';
import { shortDate } from '../../domain/dates';
import { findByName, remove } from '../../domain/items';
import { productDetail } from '../../domain/market';
import { formatMoney, percentChange } from '../../domain/money';
import { byId, latestFirst, pricedTypes, pricesFor, productOf, ranking, series } from '../../domain/prices';
import { removeFromCart } from '../../domain/shopping';
import type { Price, PriceKind } from '../../domain/types';
import { Art } from '../../ui/Art';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { useMarkets } from '../../ui/market';
import { Chip, EmptyState } from '../../ui/parts';
import { PriceChart } from '../../ui/PriceChart';
import { Change, priceLabel, unitLabel, when } from '../../ui/priceParts';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { useActions } from '../../ui/useActions';

const KIND_NAMES: Record<PriceKind, string> = { seen: 'anotado', cart: 'no carrinho', bought: 'comprado' };
const RECORDS = 30;

function History({ name }: { name: string }) {
  const session = useSession();
  const actions = useActions();
  const { nameOf } = useMarkets();
  const items = session.store.all('items');
  const prices = session.store.all('prices');
  const products = session.store.all('products');
  const map = byId(products);
  const item = findByName(items, name);
  const own = pricesFor(prices, { id: item?.id ?? null, name }, items);
  const groups = series(own);
  const [chosen, setChosen] = useState('');
  const group = groups.find((g) => g.key === chosen) ?? groups[0];
  const [all, setAll] = useState(false);

  if (!group)
    return (
      <EmptyState title={`Sem preços de ${name}`} text="Anote um preço para começar o histórico.">
        <Link
          to={`/anotar?tipo=${encodeURIComponent(name)}`}
          state={{ from: name }}
          className={styles.primary}
        >
          Anotar preço
        </Link>
      </EmptyState>
    );

  const describe = (price: Price) =>
    [productDetail(productOf(price, map)) || 'Sem marca', nameOf(price.marketId)].join(' · ');
  const first = group.prices[0]!;
  const latest = group.prices.at(-1)!;
  const rows = ranking(own, products);
  const records = [...own].sort(latestFirst);

  function destroy(price: Price) {
    // Um preço do carrinho também desmarca o item.
    const changes = price.kind === 'cart' ? removeFromCart(price, items, prices) : {};
    actions.apply({ ...changes, prices: [remove(changes.prices?.[0] ?? price)] }, 'Preço excluído.');
  }

  return (
    <>
      {groups.length > 1 && (
        <div
          className="-mx-5.5 flex gap-2 overflow-x-auto px-5.5 py-1"
          role="group"
          aria-label="Produto e mercado"
        >
          {groups.map((g) => (
            <Chip key={g.key} pressed={g.key === group.key} onClick={() => setChosen(g.key)}>
              <span className="whitespace-nowrap">{describe(g.prices[0]!)}</span>
            </Chip>
          ))}
        </div>
      )}
      <section className={`${styles.card} flex flex-col gap-2`}>
        <h2 className="text-muted font-sans text-sm! font-bold">{describe(latest)}</h2>
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-display text-4xl">{priceLabel(latest)}</span>
          {group.prices.length > 1 && (
            <span className="text-sm">
              <Change percent={percentChange(latest.cents, first.cents)} /> desde{' '}
              {shortDate(first.happenedOn)}
            </span>
          )}
        </p>
        <PriceChart key={group.key} prices={group.prices} label={`${name}, ${describe(latest)}`} />
      </section>

      {rows.length > 1 && (
        <section className="flex flex-col gap-2">
          <h2>Onde está mais em conta</h2>
          <ol className="flex flex-col gap-2">
            {rows.map(({ price, unit }, i) => (
              <li
                key={price.id}
                data-testid="ranking-row"
                className={`flex min-h-15.5 items-center justify-between gap-2.5 rounded-full px-5 py-2 ${
                  i === 0 ? 'bg-sage text-sage-ink' : 'bg-surface'
                }`}
              >
                <span className="flex min-w-0 flex-col wrap-anywhere">
                  <strong className="text-sm">{productDetail(productOf(price, map)) || 'Sem marca'}</strong>
                  <span className="text-sm">{when(price, nameOf)}</span>
                </span>
                <strong className="shrink-0 text-sm">{unitLabel(unit)}</strong>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h2>Registros</h2>
        <ul>
          {records.slice(0, all ? undefined : RECORDS).map((price) => (
            <li
              key={price.id}
              data-testid="price-record"
              className="border-line flex min-h-14 items-center gap-2 border-b py-1 last:border-b-0"
            >
              <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
                <strong className="text-sm">{when(price, nameOf)}</strong>
                <span className="text-muted text-sm">
                  {[productDetail(productOf(price, map)), KIND_NAMES[price.kind]].filter(Boolean).join(' · ')}
                </span>
              </span>
              <strong className="shrink-0 text-sm">{priceLabel(price)}</strong>
              <button
                type="button"
                aria-label={`Excluir preço de ${formatMoney(price.cents)}, ${when(price, nameOf)}`}
                className="text-muted -mr-2 flex size-11 shrink-0 items-center justify-center"
                onClick={() => destroy(price)}
              >
                <X aria-hidden size={18} />
              </button>
            </li>
          ))}
        </ul>
        {!all && records.length > RECORDS && (
          <button type="button" className={styles.text} onClick={() => setAll(true)}>
            Ver todos ({records.length})
          </button>
        )}
      </section>
    </>
  );
}

function Types() {
  const session = useSession();
  const { nameOf } = useMarkets();
  const [query, setQuery] = useState('');
  const types = pricedTypes(session.store.all('prices'), session.store.all('items'));
  const shown = types.filter((t) => normalize(t.target.name).includes(normalize(query)));

  if (!types.length)
    return (
      <EmptyState
        title="Nenhum preço ainda"
        text="Anote um preço ou registre no mercado. O histórico aparece aqui."
      >
        <Link to="/anotar" className={styles.primary}>
          Anotar o primeiro preço
        </Link>
      </EmptyState>
    );

  return (
    <>
      <input
        className={styles.input}
        type="search"
        aria-label="Buscar preço"
        placeholder="Buscar item"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="flex flex-col gap-2">
        {shown.map(({ target, latest, count }) => (
          <li key={normalize(target.name)}>
            <Link
              to={`/precos?tipo=${encodeURIComponent(target.name)}`}
              className="bg-surface shadow-soft flex min-h-15.5 items-center gap-3.5 rounded-full px-4.5 py-2"
            >
              <Art
                name={artFor({ name: target.name, sector: guess(target.name)?.sector ?? 'mercearia' })}
                size={40}
              />
              <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
                <strong>{target.name}</strong>
                <span className="text-muted text-sm">
                  {plural(count, 'registro', 'registros')} · {when(latest, nameOf)}
                </span>
              </span>
              <strong className="shrink-0 text-sm">{priceLabel(latest)}</strong>
            </Link>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="text-muted text-center">Nada encontrado.</p>}
    </>
  );
}

export function Prices() {
  const [params] = useSearchParams();
  const type = params.get('tipo')?.trim() ?? '';
  return (
    <Screen
      title={type ? `Preços de ${type}` : 'Preços'}
      nav
      header={
        <>
          <BackLink to={type ? '/precos' : '/'} label={type ? 'Voltar aos preços' : 'Voltar ao início'} />
          <Heading title="Preços" subtitle={type || null} />
          <Link
            to={type ? `/anotar?tipo=${encodeURIComponent(type)}` : '/anotar'}
            state={{ from: type }}
            className="bg-fill text-on-fill flex h-11.5 shrink-0 items-center rounded-full px-4.5 text-sm font-extrabold"
          >
            Anotar
          </Link>
        </>
      }
    >
      {type ? <History key={type} name={type} /> : <Types />}
      <Link to="/mercados" className={styles.text}>
        Gerenciar mercados
      </Link>
    </Screen>
  );
}
