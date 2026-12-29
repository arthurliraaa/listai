import { ArrowRight, ChevronRight, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { artFor } from '../domain/catalog';
import { greeting, isoDate, longDate, monthName } from '../domain/dates';
import { monthSummary } from '../domain/events';
import { alive, counts, expiryAlerts, expiryInfo } from '../domain/items';
import { formatMoney } from '../domain/money';
import { suggestRecipe } from '../domain/recipes';
import { monthlySpending } from '../domain/spending';
import { StarterPicker } from '../ui/StarterPicker';
import { Blob } from '../ui/Art';
import { useForecast } from '../ui/ForecastCard';
import { recipePath, usePantry } from '../ui/recipes';
import { Screen } from '../ui/layout';
import { EmptyState, LEVEL_TONE, Tag, itemPath } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';
import { SYNC_TEXT, plural } from '../ui/syncText';
import { hasLocal } from './house/local';
import { NextPlan } from './plans/NextPlan';

const ALERTS_SHOWN = 3;

function Row({ to, title, children }: { to: string; title: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="border-line flex min-h-13.5 items-center gap-1.5 border-b text-sm last:border-b-0"
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2.5">
        <strong>{title}</strong>
        {children}
      </span>
      <ChevronRight aria-hidden size={18} className="text-muted -mr-1.5 shrink-0" />
    </Link>
  );
}

export function Home() {
  const session = useSession();
  const now = new Date();
  const today = isoDate(now);
  const items = session.store.all('items');
  const total = counts(items);
  const alerts = expiryAlerts(items, today);
  const waste = monthSummary(session.store.all('events'), today).wasted;
  const notice = session.household ? SYNC_TEXT[session.syncStatus] : undefined;
  const { total: amount } = useForecast();
  const spent = monthlySpending(session.store.all('prices'), today, 1)[0]!.cents;
  const recipe = suggestRecipe(session.store.all('recipes'), usePantry());

  const quick = alive(items).length < 6 && <StarterPicker />;

  return (
    <Screen
      title="Início"
      nav
      wide
      header={
        <>
          <div className="min-w-0 flex-1">
            <p className="text-muted text-sm">{longDate(now)}</p>
            <h1 className="text-4xl">{greeting(now.getHours())}</h1>
          </div>
          <Link
            to="/casa"
            aria-label={session.household ? `Casa ${session.household.name}` : 'Casa e ajustes'}
            className={styles.round}
          >
            <Users aria-hidden size={22} />
          </Link>
        </>
      }
    >
      {notice && (
        <p role="status" className="bg-honey text-honey-ink rounded-2xl px-4 py-2.5 text-sm font-bold">
          {notice}
        </p>
      )}

      {session.household && hasLocal(session.localSummary()) && (
        <Link
          to="/casa"
          className="bg-honey text-honey-ink flex min-h-14 items-center justify-between gap-2.5 rounded-[28px] px-5 py-2.5 text-sm font-bold"
        >
          Há itens guardados só neste aparelho. Levar para a casa
          <ArrowRight aria-hidden size={20} className="shrink-0" />
        </Link>
      )}

      {total.total === 0 ? (
        <>
          <EmptyState
            title="Comece pela despensa"
            text="Cadastre o que existe em casa. O que estiver acabando ou faltando entra sozinho na lista."
          >
            <Link to="/novo" className={styles.primary}>
              Adicionar alimento
            </Link>
          </EmptyState>
          <NextPlan />
          {quick}
        </>
      ) : (
        <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-7">
          <div className="flex min-w-0 flex-col gap-3.5">
            {alerts.length > 0 ? (
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2.5">
                  <h2>Use primeiro</h2>
                  {alerts.length > ALERTS_SHOWN ? (
                    <Link
                      to="/despensa?status=vencendo"
                      className="text-accent -my-2 flex min-h-11 items-center text-sm font-extrabold"
                    >
                      Ver todos ({alerts.length})
                    </Link>
                  ) : (
                    <span className="text-muted text-sm">
                      {plural(alerts.length, 'alerta de validade', 'alertas de validade')}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {alerts.slice(0, ALERTS_SHOWN).map((item) => {
                    const expiry = expiryInfo(item, today)!;
                    return (
                      <Link
                        key={item.id}
                        to={itemPath(item)}
                        data-testid="alert-card"
                        className={`${styles.card} flex flex-col items-center gap-2 px-1.5! py-3.5! text-center text-sm`}
                      >
                        <Blob name={artFor(item)} size={48} />
                        <strong className="max-w-full truncate">{item.name}</strong>
                        <Tag tone={LEVEL_TONE[expiry.level]}>{expiry.short}</Tag>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ) : (
              <div className="bg-sage text-sage-ink rounded-[28px] px-5 py-4 font-bold">
                Nenhum alerta de validade agora. Informe a validade de um item para ser avisado.
              </div>
            )}

            {recipe && (
              <Link
                to={recipePath(recipe.recipe)}
                className="bg-sage text-sage-ink flex min-h-14 items-center justify-between gap-2.5 rounded-[28px] px-5 py-2 text-sm font-bold"
              >
                <span className="min-w-0 wrap-anywhere">
                  {recipe.recipe.name} aproveita: {recipe.item.name.toLocaleLowerCase('pt-BR')}
                </span>
                <ArrowRight aria-hidden size={20} className="shrink-0" />
              </Link>
            )}

            <Link
              to="/lista"
              className="bg-fill text-on-fill flex items-center justify-between gap-3 rounded-[32px] px-5.5 py-5"
            >
              <span className="flex flex-col">
                <span className="text-sm">{amount ? 'Próxima feira, previsão' : 'Próxima feira'}</span>
                <span className="font-display text-4xl leading-tight">
                  {amount
                    ? formatMoney(amount)
                    : total.onList
                      ? plural(total.onList, 'item', 'itens')
                      : 'Lista vazia'}
                </span>
                <span className="text-sm">
                  {amount
                    ? `${plural(total.onList, 'item', 'itens')} na lista`
                    : total.onList
                      ? 'na lista de compras'
                      : 'nada para repor agora'}
                </span>
              </span>
              <span className="bg-on-fill text-fill flex size-13 shrink-0 items-center justify-center rounded-full">
                <ArrowRight aria-hidden size={22} />
              </span>
            </Link>

            <NextPlan />
          </div>
          <div className="flex min-w-0 flex-col gap-3.5">
            <div className={`${styles.card} py-1!`}>
              <Row to="/despensa?status=repor" title="Repor em casa">
                <span className="text-muted">
                  {total.acabando} acabando · {total.falta} faltando
                </span>
              </Row>
              <Row to="/despensa" title="Na despensa">
                <span className="text-muted">{plural(total.total, 'item', 'itens')}</span>
              </Row>
              <Row to="/gastos" title={`Gastos em ${monthName(today)}`}>
                <span className="text-muted">{formatMoney(spent)}</span>
              </Row>
              <Row to="/precos" title="Preços e mercados">
                <span className="text-muted">ver histórico</span>
              </Row>
              <Row to="/desperdicio" title={`Desperdício em ${monthName(today)}`}>
                <span className={waste ? 'text-berry-ink font-bold' : 'text-muted'}>
                  {waste ? plural(waste, 'registro', 'registros') : 'nenhum'}
                </span>
              </Row>
            </div>
            {quick}
          </div>
        </div>
      )}
    </Screen>
  );
}
