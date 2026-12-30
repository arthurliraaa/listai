// "Onde comprar esta lista": uma linha com a resposta; aberta, mostra o total em cada mercado. Tocar em um passa a comprar nele.
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { compareMarkets } from '../domain/compareMarkets';
import { shortDate } from '../domain/dates';
import { formatMoney } from '../domain/money';
import { selectMarket, useMarkets } from './market';
import { Tag } from './parts';
import { useSession } from './session';
import { styles } from './styles';
import { useToast } from './toastContext';
import { plural } from './syncText';

export function MarketCompare() {
  const { store } = useSession();
  const { markets, current } = useMarkets();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { rows, unknown } = compareMarkets(
    store.all('items'),
    store.all('prices'),
    store.all('products'),
    markets,
  );
  if (rows.length < 2) return null;
  const best = rows.find((r) => r.best);
  const here = rows.find((r) => r.market.id === current?.id);
  const saving = best ? (here ?? rows.at(-1)!).cents - best.cents : 0;
  return (
    <section aria-label="Onde comprar esta lista" className={`${styles.card} py-1!`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center justify-between gap-3 text-left text-sm"
      >
        <span className="min-w-0 wrap-anywhere">
          {!best ? (
            <strong>Comparar os mercados</strong>
          ) : saving > 0 ? (
            <>
              <strong>{best.market.name}</strong> sai <strong>{formatMoney(saving)}</strong> mais barato
            </>
          ) : (
            <>
              <strong>{best.market.name}</strong> é o mais barato para esta lista
            </>
          )}
        </span>
        <ChevronDown
          aria-hidden
          size={20}
          className={`text-accent shrink-0 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <>
          <ul>
            {rows.map((r) => (
              <li key={r.market.id} className="border-line border-b last:border-b-0">
                <button
                  type="button"
                  data-testid="market-total"
                  aria-pressed={r.market.id === current?.id}
                  onClick={() => {
                    selectMarket(r.market.id);
                    setOpen(false);
                    toast(`Comprando em: ${r.market.name}.`);
                  }}
                  className="flex min-h-14 w-full items-center justify-between gap-3 py-1.5 text-left"
                >
                  <span className="flex min-w-0 flex-col wrap-anywhere">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <strong>{r.market.name}</strong>
                      {r.best && <Tag tone="sage">Mais barato</Tag>}
                      {r.market.id === current?.id && <Tag tone="honey">Escolhido</Tag>}
                    </span>
                    <span className="text-muted text-sm">
                      {r.borrowed
                        ? `${r.borrowed === 1 ? 'Falta 1 preço' : `Faltam ${r.borrowed} preços`} aqui: usei o de outro mercado`
                        : `Preços desde ${shortDate(r.oldest)}`}
                    </span>
                  </span>
                  <strong className="font-display shrink-0 text-xl">{formatMoney(r.cents)}</strong>
                </button>
              </li>
            ))}
          </ul>
          {unknown > 0 && (
            <p className="text-muted text-sm">
              {plural(
                unknown,
                'item sem preço em lugar nenhum ficou',
                'itens sem preço em lugar nenhum ficaram',
              )}{' '}
              de fora.
            </p>
          )}
        </>
      )}
    </section>
  );
}
