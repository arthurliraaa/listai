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

/** Previsão da feira: o que já está no carrinho mais a estimativa do que falta. `compact`: uma linha só. */
export function ForecastCard({ compact, children }: { compact?: boolean; children?: ReactNode }) {
  const { total, inCart, remaining, unknown, estimates, last } = useForecast();
  if (!total && !unknown.length) return null;
  if (!total)
    return (
      <section
        aria-label="Previsão da feira"
        className="bg-fill text-on-fill flex flex-wrap items-center justify-between gap-x-3 rounded-[28px] py-2 pr-2 pl-5"
      >
        <span className="min-w-0 flex-[1_1_10rem] py-1 text-sm font-bold">
          Anote preços para ver a previsão
        </span>
        {children}
      </section>
    );
  if (compact)
    return (
      <section
        aria-label="Previsão da feira"
        className="bg-fill text-on-fill flex items-center justify-between gap-3 rounded-full py-1.5 pr-1.5 pl-5"
      >
        <span className="min-w-0 text-sm leading-tight font-bold">
          Previsão <span data-testid="forecast-total">{formatMoney(total)}</span>
          {inCart > 0 && <span className="block">No carrinho {formatMoney(inCart)}</span>}
        </span>
        {children}
      </section>
    );
  // Só compara com a última feira quando nenhum item ficou sem preço.
  const change = last && total && !unknown.length ? percentChange(total, last.total) : null;
  return (
    <section
      aria-label="Previsão da feira"
      className="bg-fill text-on-fill flex flex-col gap-1.5 rounded-[32px] px-5.5 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-col">
          <span className="text-sm font-bold">Previsão da feira</span>
          <span className="font-display text-[2rem] leading-tight" data-testid="forecast-total">
            {formatMoney(total)}
          </span>
        </div>
        {children}
      </div>
      {inCart > 0 && remaining > 0 && (
        <div aria-hidden className="flex h-2.5 gap-0.5">
          <span
            className="bg-on-fill rounded-full motion-safe:transition-[flex-grow] motion-safe:duration-500"
            style={{ flex: `${inCart} 1 0` }}
          />
          <span
            className="bg-on-fill rounded-full motion-safe:transition-[flex-grow] motion-safe:duration-500 opacity-35"
            style={{ flex: `${remaining} 1 0` }}
          />
        </div>
      )}
      {inCart > 0 && (
        <div className="flex flex-wrap justify-between gap-x-2 text-sm font-bold">
          <span>No carrinho {formatMoney(inCart)}</span>
          {estimates.size > 0 && (
            <span>
              Faltam {estimates.size}: {formatMoney(remaining)}
            </span>
          )}
        </div>
      )}
      {change !== null && (
        <span className="text-sm font-semibold">
          {change === 0 ? 'Igual a' : `${change > 0 ? '▲' : '▼'} ${formatPercent(change)} sobre`}{' '}
          {formatMoney(last!.total)} de {shortDate(last!.happenedOn)}
        </span>
      )}
      {unknown.length > 0 && (
        <span className="text-sm font-semibold">
          {plural(unknown.length, 'item sem preço anterior ficou', 'itens sem preço anterior ficaram')} de
          fora.
        </span>
      )}
    </section>
  );
}
