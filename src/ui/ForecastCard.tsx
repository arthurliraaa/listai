import type { ReactNode } from 'react';
import { shortDate } from '../domain/dates';
import { formatMoney, percentChange, formatPercent } from '../domain/money';
import { forecast, purchases } from '../domain/prices';
import { useMarkets } from './market';
import { useSession } from './session';
import { plural } from './syncText';

export function useForecast() {
  const session = useSession();
  const { current } = useMarkets();
  const prices = session.store.all('prices');
  return {
    ...forecast(session.store.all('items'), prices, session.store.all('products'), current?.id ?? null),
    last: purchases(prices)[0] ?? null,
  };
}

/** Previsão da feira: o que já está no carrinho mais a estimativa do que falta. */
export function ForecastCard({ children }: { children?: ReactNode }) {
  const { total, inCart, remaining, missing, unknown, estimates, last } = useForecast();
  if (!total && !unknown.length) return null;
  // Só compara com a última feira quando nenhum item ficou sem preço.
  const change = last && total && !unknown.length ? percentChange(total, last.total) : null;
  return (
    <section
      aria-label="Previsão da feira"
      className="bg-fill text-on-fill flex flex-col gap-1.5 rounded-[32px] px-5.5 py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-xs font-bold">Previsão da feira</span>
          <span className="font-display text-4xl leading-tight" data-testid="forecast-total">
            {total ? formatMoney(total) : '—'}
          </span>
        </div>
        {children}
      </div>
      {inCart > 0 && remaining > 0 && (
        <div aria-hidden className="flex h-2.5 gap-0.5">
          <span className="bg-on-fill rounded-full" style={{ flex: `${inCart} 1 0` }} />
          <span className="bg-on-fill rounded-full opacity-35" style={{ flex: `${remaining} 1 0` }} />
        </div>
      )}
      {inCart > 0 && (
        <div className="flex flex-wrap justify-between gap-x-2 text-xs font-bold">
          <span>No carrinho {formatMoney(inCart)}</span>
          {estimates.size > 0 && (
            <span>
              Faltam {estimates.size}: {formatMoney(remaining)}
            </span>
          )}
        </div>
      )}
      {change !== null && (
        <span className="text-xs font-semibold">
          {change === 0 ? 'Igual a' : `${change > 0 ? '▲' : '▼'} ${formatPercent(change)} sobre`}{' '}
          {formatMoney(last!.total)} de {shortDate(last!.happenedOn)}
        </span>
      )}
      {unknown.length > 0 && (
        <span className="text-xs font-semibold">
          {plural(unknown.length, 'item sem preço anterior ficou', 'itens sem preço anterior ficaram')} de
          fora{missing.length === unknown.length && !inCart ? '. Anote preços para a previsão aparecer' : ''}.
        </span>
      )}
    </section>
  );
}
