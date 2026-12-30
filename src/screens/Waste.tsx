// Desperdício: quanto estragou em cada mês e o que mais se perde.
import { isoDate, monthName, shortDate } from '../domain/dates';
import { wasteReport } from '../domain/events';
import { formatMoney } from '../domain/money';
import { withCents } from '../domain/wasteCost';
import { BackLink, Heading, Screen } from '../ui/layout';
import { EmptyState } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';
import { plural } from '../ui/syncText';

const RECORDS = 15;

export function Waste() {
  const { store } = useSession();
  const { months, top, recent } = wasteReport(
    withCents(store.all('events'), store.all('prices'), store.all('products'), store.all('items')),
    isoDate(),
  );
  const highest = Math.max(...months.map((m) => m.wasted), 1);
  const now = months.at(-1)!;
  return (
    <Screen
      title="Desperdício"
      nav
      header={
        <>
          <BackLink to="/" label="Voltar ao início" />
          <Heading title="Desperdício" subtitle="Últimos 6 meses" />
        </>
      }
    >
      {!recent.length ? (
        <EmptyState
          title="Nada foi perdido"
          text={'Quando algo estragar, abra o item e toque em "Estragou". O registro aparece aqui.'}
        />
      ) : (
        <>
          <section className={`${styles.card} flex flex-col gap-3`}>
            <h2 className="text-muted font-sans text-sm! font-bold">Em {monthName(now.month)}, até agora</h2>
            <p className="font-display -mt-2 text-4xl">
              {now.cents
                ? `Cerca de ${formatMoney(now.cents)}`
                : now.wasted
                  ? plural(now.wasted, 'item perdido', 'itens perdidos')
                  : 'Nada perdido'}
            </p>
            {now.cents > 0 && (
              <p className="-mt-2 text-sm">
                {plural(now.wasted, 'item perdido', 'itens perdidos')}
                {now.unpriced > 0 && `, ${now.unpriced} sem preço registrado e fora do valor`}
              </p>
            )}
            <ul className="flex h-36 gap-2">
              {months.map((m) => (
                <li
                  key={m.month}
                  className="flex flex-1 flex-col items-center justify-end gap-1 text-sm font-bold"
                >
                  <span>{m.wasted || ''}</span>
                  <span
                    aria-hidden
                    className={`grow-y w-full max-w-9 rounded-t-[4px] ${m.wasted ? 'bg-berry-ink' : 'bg-line'}`}
                    style={{ height: m.wasted ? `${(m.wasted / highest) * 60}%` : '2px' }}
                  />
                  <span className="text-muted">
                    <span aria-hidden>{monthName(m.month)!.slice(0, 3)}</span>
                    <span className="sr-only">
                      {monthName(m.month)}: {m.wasted}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          {top[0]!.times > 1 && (
            <section className="flex flex-col gap-1">
              <h2>O que mais estraga</h2>
              <ul>
                {top.map((t) => (
                  <li
                    key={t.name}
                    className="border-line flex min-h-12 items-center justify-between gap-3 border-b last:border-b-0"
                  >
                    <strong className="min-w-0 wrap-anywhere">{t.name}</strong>
                    <span className="text-muted shrink-0 text-sm">{plural(t.times, 'vez', 'vezes')}</span>
                  </li>
                ))}
              </ul>
              <p className="text-muted text-sm">
                Vale comprar menos de cada vez ou antecipar o aviso de validade.
              </p>
            </section>
          )}
          <section className="flex flex-col gap-1">
            <h2>Registros</h2>
            <ul className="text-sm">
              {recent.slice(0, RECORDS).map((e) => (
                <li
                  key={e.id}
                  data-testid="waste-row"
                  className="border-line flex min-h-11 items-center justify-between gap-3 border-b last:border-b-0"
                >
                  <span className="min-w-0 wrap-anywhere">{e.itemName}</span>
                  <span className="text-muted shrink-0">
                    {e.cents ? `≈ ${formatMoney(e.cents)} · ` : ''}
                    {shortDate(e.happenedOn)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </Screen>
  );
}
