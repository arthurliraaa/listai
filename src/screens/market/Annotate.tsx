// Só anotar um preço, dizendo em qual mercado e quando. Não mexe na lista nem no carrinho.
import { useLocation, useSearchParams } from 'react-router';
import { shortDate } from '../../domain/dates';
import { findByName } from '../../domain/items';
import { pricesFor, reference } from '../../domain/prices';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { useMarkets } from '../../ui/market';
import { MarketChoice, NewMarketForm } from '../../ui/MarketPicker';
import { PriceForm } from '../../ui/PriceForm';
import { priceLabel } from '../../ui/priceParts';
import { useSession } from '../../ui/session';
import { useLeave } from '../../ui/useLeave';
import { TypeCard } from '../../ui/TypeCard';
import { TypePicker } from '../../ui/TypePicker';

function LastByMarket({ name }: { name: string }) {
  const session = useSession();
  const { markets } = useMarkets();
  const items = session.store.all('items');
  const item = findByName(items, name);
  const own = pricesFor(session.store.all('prices'), { id: item?.id ?? null, name }, items);
  const rows = markets.flatMap((market) => {
    const last = reference(own.filter((p) => p.marketId === market.id));
    return last ? [{ market, last }] : [];
  });
  if (!rows.length) return null;
  return (
    <section>
      <h2 className="text-muted text-base! font-semibold">Último preço em cada mercado</h2>
      <ul className="text-sm">
        {rows.map(({ market, last }) => (
          <li
            key={market.id}
            className="border-line flex min-h-11 items-center justify-between gap-2.5 border-b last:border-b-0"
          >
            <strong className="min-w-0 wrap-anywhere">{market.name}</strong>
            <span className="text-muted">
              {shortDate(last.happenedOn)} · <strong className="text-ink">{priceLabel(last)}</strong>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Annotate() {
  const [params, setParams] = useSearchParams();
  const leave = useLeave();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const type = params.get('tipo')?.trim() ?? '';
  const { markets, current } = useMarkets();

  return (
    <Screen
      title="Anotar preço"
      header={
        <>
          <BackLink to={type ? `/precos?tipo=${encodeURIComponent(type)}` : '/precos'} label="Voltar" />
          <Heading title="Anotar preço" subtitle="Não entra no carrinho" />
        </>
      }
    >
      {!current ? (
        <NewMarketForm title="Em qual mercado?" />
      ) : !type ? (
        <TypePicker onPick={(name) => setParams({ tipo: name }, { replace: true })} />
      ) : (
        <>
          <TypeCard name={type} action="Trocar" onAction={() => setParams({}, { replace: true })} />
          <MarketChoice markets={markets} current={current} />
          <PriceForm
            key={type}
            subject={{ itemName: type }}
            market={current}
            mode="note"
            onDone={() => leave(`/precos?tipo=${encodeURIComponent(type)}`, from === type)}
          />
          <LastByMarket name={type} />
        </>
      )}
    </Screen>
  );
}
