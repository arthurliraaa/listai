// Gastos: quanto a casa gastou em cada mês e os preços que mais mudaram.
import { useState } from 'react';
import { Link } from 'react-router';
import { isoDate, monthName, shortDate } from '../domain/dates';
import { formatMoney, percentChange } from '../domain/money';
import { SECTOR_NAMES } from '../domain/sectors';
import { monthlySpending, priceChanges, spendingBySector } from '../domain/spending';
import { BudgetCard } from '../ui/BudgetCard';
import { BackLink, Heading, Screen } from '../ui/layout';
import { useMarkets } from '../ui/market';
import { EmptyState } from '../ui/parts';
import { Change, priceLabel } from '../ui/priceParts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';
import { plural } from '../ui/syncText';

export function Spending() {
  const session = useSession();
  const { nameOf } = useMarkets();
  const today = isoDate();
  const prices = session.store.all('prices');
  const months = monthlySpending(prices, today);
  const changes = priceChanges(prices, session.store.all('items'), today);
  const [chosen, setChosen] = useState(months.at(-1)!.month);
  const index = Math.max(
    months.findIndex((m) => m.month === chosen),
    0,
  );
  const month = months[index]!;
  const before = months[index - 1];
  const sectors = spendingBySector(
    prices,
    session.store.all('items'),
    session.store.all('products'),
    month.purchases.map((p) => p.id),
  );
  const highest = Math.max(...months.map((m) => m.cents));
  const current = month.month === today.slice(0, 7);

  return (
    <Screen
      title="Gastos"
      nav
      header={
        <>
          <BackLink to="/" label="Voltar ao início" />
          <Heading title="Gastos" subtitle="Últimos 6 meses" />
        </>
      }
    >
      <BudgetCard spent={months.at(-1)!.cents} />
      {!highest ? (
        <EmptyState
          title="Nenhuma compra nestes meses"
          text="Quando você finalizar uma compra com preços, o gasto do mês aparece aqui."
        >
          <Link to="/lista" className={styles.primary}>
            Ver a lista
          </Link>
        </EmptyState>
      ) : (
        <>
          <section className={`${styles.card} flex flex-col gap-3`}>
            <div data-testid="month-total" aria-live="polite">
              <h2 className="text-muted font-sans text-sm! font-bold">
                Gasto em {monthName(month.month)}
                {current && ', até agora'}
              </h2>
              <p className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-display text-4xl">{formatMoney(month.cents)}</span>
                {before && before.cents > 0 && month.cents > 0 && (
                  <span className="text-sm">
                    <Change percent={percentChange(month.cents, before.cents)} /> em relação a{' '}
                    {monthName(before.month)}
                  </span>
                )}
              </p>
            </div>
            <div className="border-line flex h-36 gap-0.5 border-b" role="group" aria-label="Gasto por mês">
              {months.map((m) => (
                <button
                  key={m.month}
                  type="button"
                  aria-pressed={m.month === month.month}
                  aria-label={`${monthName(m.month)}: ${formatMoney(m.cents)}`}
                  onClick={() => setChosen(m.month)}
                  className="group flex h-full flex-1 flex-col justify-end px-1.5"
                >
                  {m.cents > 0 && (
                    <span
                      className="grow-y bg-accent mx-auto w-full max-w-9 rounded-t-[4px] opacity-45 group-aria-pressed:opacity-100"
                      style={{ height: `${Math.max((m.cents / highest) * 100, 3)}%` }}
                    />
                  )}
                </button>
              ))}
            </div>
            <div aria-hidden className="text-muted -mt-1.5 flex gap-0.5 text-center text-sm font-bold">
              {months.map((m) => (
                <span key={m.month} className={`flex-1 ${m.month === month.month ? 'text-ink' : ''}`}>
                  {monthName(m.month)!.slice(0, 3)}
                </span>
              ))}
            </div>
            <p className="text-muted text-sm">Soma as compras finalizadas, só os itens com preço.</p>
          </section>

          {sectors.length > 0 && (
            <section aria-label="Gasto por setor" className="flex flex-col gap-2">
              <h2>Para onde foi em {monthName(month.month)}</h2>
              <ul className="flex flex-col gap-2.5">
                {sectors.map(({ sector, cents }) => (
                  <li key={sector} data-testid="sector-spending" className="flex flex-col gap-1 text-sm">
                    <span className="flex justify-between gap-3">
                      <strong>{SECTOR_NAMES[sector]}</strong>
                      <span>
                        {formatMoney(cents)}{' '}
                        <span className="text-muted">· {Math.round((cents / month.cents) * 100)}%</span>
                      </span>
                    </span>
                    <span aria-hidden className="bg-line h-2 overflow-hidden rounded-full">
                      <span
                        className="bg-accent block h-full rounded-full"
                        style={{ width: `${(cents / sectors[0]!.cents) * 100}%` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h2>Compras de {monthName(month.month)}</h2>
            {!month.purchases.length && <p className="text-muted text-sm">Nenhuma compra neste mês.</p>}
            <ul>
              {month.purchases.map((p) => (
                <li
                  key={p.id}
                  data-testid="purchase"
                  className="border-line flex min-h-14 items-center justify-between gap-2.5 border-b py-1 last:border-b-0"
                >
                  <span className="flex min-w-0 flex-col wrap-anywhere">
                    <strong className="text-sm">
                      {shortDate(p.happenedOn)} · {p.marketIds.map(nameOf).join(', ')}
                    </strong>
                    <span className="text-muted text-sm">{plural(p.count, 'item', 'itens')}</span>
                  </span>
                  <strong className="shrink-0 text-sm">{formatMoney(p.total)}</strong>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {changes.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2>Preços que mais mudaram</h2>
          <ul className="flex flex-col gap-2">
            {changes.map((c) => (
              <li key={c.name} data-testid="price-change">
                <Link
                  to={`/precos?tipo=${encodeURIComponent(c.name)}`}
                  className="bg-surface shadow-soft flex min-h-15.5 items-center justify-between gap-2.5 rounded-full px-5 py-2"
                >
                  <span className="flex min-w-0 flex-col wrap-anywhere">
                    <strong className="text-sm">{c.name}</strong>
                    <span className="text-muted text-sm">
                      {formatMoney(c.before.cents)} → {priceLabel(c.now)} · {nameOf(c.now.marketId)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm">
                    <Change percent={c.percent} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
