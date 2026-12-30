import { useState, type FormEvent } from 'react';
import { remove } from '../../domain/items';
import {
  MARKET_KIND_NAMES,
  MARKET_NAME_MAX,
  findMarket,
  setSectorOrder,
  updateMarket,
} from '../../domain/market';
import { livePrices } from '../../domain/prices';
import { SECTOR_IDS, SECTOR_NAMES, type SectorId } from '../../domain/sectors';
import type { Market } from '../../domain/types';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { useMarkets } from '../../ui/market';
import { NewMarketForm } from '../../ui/MarketPicker';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { useActions } from '../../ui/useActions';

/** Tocar nos setores na ordem em que se passa por eles; os não tocados ficam depois, na ordem comum. */
function SectorOrder({ market }: { market: Market }) {
  const { record } = useActions();
  const chosen = market.sectorOrder ?? [];
  const toggle = (id: SectorId) =>
    record({
      markets: [
        setSectorOrder(market, chosen.includes(id) ? chosen.filter((s) => s !== id) : [...chosen, id]),
      ],
    });
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-sm">
        Toque nos setores na ordem em que você passa por eles. A lista segue essa ordem.
      </p>
      <div role="group" aria-label={`Ordem dos setores em ${market.name}`} className="flex flex-wrap gap-2">
        {SECTOR_IDS.map((id) => {
          const place = chosen.indexOf(id) + 1;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={place > 0}
              onClick={() => toggle(id)}
              className={`press min-h-11 rounded-full border px-4 text-sm font-bold ${place ? 'bg-fill text-on-fill border-fill' : 'border-edge'}`}
            >
              {place > 0 && `${place}. `}
              {SECTOR_NAMES[id]}
            </button>
          );
        })}
      </div>
      {chosen.length > 0 && (
        <button
          type="button"
          className={styles.text}
          onClick={() => record({ markets: [setSectorOrder(market, null)] })}
        >
          Limpar e usar a ordem comum
        </button>
      )}
    </div>
  );
}

function Row({ market, count }: { market: Market; count: number }) {
  const session = useSession();
  const { apply } = useActions();
  const [name, setName] = useState<string | null>(null); // null: não está editando
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [ordering, setOrdering] = useState(false);

  function rename(event: FormEvent) {
    event.preventDefault();
    try {
      const twin = findMarket(session.store.all('markets'), name!);
      if (twin && twin.id !== market.id) throw new Error('Já existe um mercado com esse nome.');
      const updated = updateMarket(market, { name: name! });
      if (apply({ markets: [updated] }, `${updated.name} salvo.`)) setName(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <li className={`${styles.card} flex flex-col gap-1.5`} data-testid="market-row">
      {name === null ? (
        <>
          <strong className="wrap-anywhere">{market.name}</strong>
          <span className="text-muted text-sm">
            {MARKET_KIND_NAMES[market.kind]} · {plural(count, 'preço', 'preços')}
          </span>
          <div className="flex flex-wrap gap-x-2">
            <button type="button" className={styles.text} onClick={() => setName(market.name)}>
              Renomear
            </button>
            {market.kind === 'loja' && (
              <button
                type="button"
                aria-expanded={ordering}
                className={styles.text}
                onClick={() => setOrdering(!ordering)}
              >
                Setores
              </button>
            )}
            <button
              type="button"
              className={styles.textDanger}
              onClick={() => {
                if (!confirming) setConfirming(true);
                else apply({ markets: [remove(market)] }, `${market.name} excluído.`);
              }}
            >
              {confirming ? 'Toque de novo para excluir' : 'Excluir'}
            </button>
          </div>
          {ordering && <SectorOrder market={market} />}
        </>
      ) : (
        <form noValidate className="flex flex-col gap-2" onSubmit={rename}>
          <input
            className="bg-bg min-h-12 w-full rounded-full px-4.5 text-base"
            aria-label="Novo nome"
            maxLength={MARKET_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {error && (
            <p role="alert" className="text-berry-ink text-sm font-bold">
              {error}
            </p>
          )}
          <button type="submit" className={styles.primary}>
            Salvar nome
          </button>
        </form>
      )}
    </li>
  );
}

export function Markets() {
  const session = useSession();
  const { markets } = useMarkets();
  const prices = livePrices(session.store.all('prices'));
  return (
    <Screen
      title="Mercados"
      nav
      header={
        <>
          <BackLink to="/precos" label="Voltar aos preços" />
          <Heading title="Mercados" />
        </>
      }
    >
      <ul className="flex flex-col gap-2.5">
        {markets.map((market) => (
          <Row
            key={market.id}
            market={market}
            count={prices.filter((p) => p.marketId === market.id).length}
          />
        ))}
      </ul>
      <NewMarketForm />
      <p className="text-muted text-center text-sm">
        Ao excluir um mercado, os preços registrados nele continuam no histórico.
      </p>
    </Screen>
  );
}
