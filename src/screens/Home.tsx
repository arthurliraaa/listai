import { ArrowRight, Users } from 'lucide-react';
import { Link } from 'react-router';
import { artFor } from '../domain/catalog';
import { greeting, isoDate, longDate, monthName } from '../domain/dates';
import { monthSummary } from '../domain/events';
import { alive, counts, expiryAlerts, expiryInfo, findByName } from '../domain/items';
import { formatMoney } from '../domain/money';
import { suggestRecipe } from '../domain/recipes';
import { monthlySpending } from '../domain/spending';
import { Blob } from '../ui/Art';
import { useForecast } from '../ui/ForecastCard';
import { recipePath, usePantry } from '../ui/recipes';
import { Screen } from '../ui/layout';
import { EmptyState, Chip, LEVEL_TONE, Tag, itemPath } from '../ui/parts';
import { useSession } from '../ui/session';
import { styles } from '../ui/styles';
import { SYNC_TEXT, plural } from '../ui/syncText';
import { useToast } from '../ui/toastContext';
import { useActions } from '../ui/useActions';
import { NextPlan } from './plans/NextPlan';

const SUGGESTIONS = ['Arroz', 'Feijão', 'Café', 'Leite', 'Açúcar', 'Óleo', 'Ovos', 'Detergente'];
const row =
  'border-line flex min-h-13.5 flex-wrap items-center justify-between gap-x-2.5 border-b text-sm last:border-b-0';

export function Home() {
  const session = useSession();
  const { quickAdd } = useActions();
  const toast = useToast();
  const now = new Date();
  const today = isoDate(now);
  const items = session.store.all('items');
  const total = counts(items);
  const alerts = expiryAlerts(items, today);
  const waste = monthSummary(session.store.all('events'), today).wasted;
  const missing = SUGGESTIONS.filter((name) => !findByName(items, name));
  const notice = session.household ? SYNC_TEXT[session.syncStatus] : undefined;
  const { total: amount } = useForecast();
  const spent = monthlySpending(session.store.all('prices'), today, 1)[0]!.cents;
  const recipe = suggestRecipe(session.store.all('recipes'), usePantry());

  const quick = missing.length > 0 && alive(items).length < 6 && (
    <section className="flex flex-col gap-2.5">
      <h2>Adicione rápido</h2>
      <p className="text-muted text-[13px]">Toque no que você tem em casa.</p>
      <div className="flex flex-wrap gap-2">
        {missing.map((name) => (
          <Chip
            key={name}
            onClick={() => {
              if (quickAdd(name)) toast(`${name} está na despensa.`);
            }}
          >
            {name}
          </Chip>
        ))}
      </div>
    </section>
  );

  return (
    <Screen
      title="Início"
      nav
      header={
        <>
          <div className="min-w-0 flex-1">
            <p className="text-muted text-[13px]">{longDate(now)}</p>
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
        <p role="status" className="bg-honey text-honey-ink rounded-2xl px-4 py-2.5 text-[13px] font-bold">
          {notice}
        </p>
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
        </>
      ) : (
        <>
          {alerts.length > 0 ? (
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2.5">
                <h2>Use primeiro</h2>
                <span className="text-muted text-[13px]">
                  {plural(alerts.length, 'alerta de validade', 'alertas de validade')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {alerts.map((item) => {
                  const expiry = expiryInfo(item, today)!;
                  return (
                    <Link
                      key={item.id}
                      to={itemPath(item)}
                      data-testid="alert-card"
                      className={`${styles.card} flex flex-col items-center gap-2 px-1.5! py-3.5! text-center text-[13px]`}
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
              <span className="text-[13px]">{amount ? 'Próxima feira, previsão' : 'Próxima feira'}</span>
              <span className="font-display text-4xl leading-tight">
                {amount
                  ? formatMoney(amount)
                  : total.onList
                    ? plural(total.onList, 'item', 'itens')
                    : 'Lista vazia'}
              </span>
              <span className="text-[13px]">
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

          <div className={`${styles.card} py-1!`}>
            <Link to="/despensa?status=repor" className={row}>
              <strong>Repor em casa</strong>
              <span className="text-muted">
                {total.acabando} acabando · {total.falta} faltando
              </span>
            </Link>
            <Link to="/despensa" className={row}>
              <strong>Na despensa</strong>
              <span className="text-muted">{plural(total.total, 'item', 'itens')}</span>
            </Link>
            <Link to="/gastos" className={row}>
              <strong>Gastos em {monthName(today)}</strong>
              <span className="text-muted">{spent ? formatMoney(spent) : 'ver meses'}</span>
            </Link>
            <Link to="/precos" className={row}>
              <strong>Preços e mercados</strong>
              <span className="text-muted">ver histórico</span>
            </Link>
            <div className={row}>
              <strong>Desperdício em {monthName(today)}</strong>
              <span className={waste ? 'text-berry-ink font-bold' : 'text-muted'}>
                {waste ? plural(waste, 'registro', 'registros') : 'nenhum'}
              </span>
            </div>
          </div>
        </>
      )}
      {quick}
    </Screen>
  );
}
