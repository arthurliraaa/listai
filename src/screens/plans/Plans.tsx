import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { formatMoney } from '../../domain/money';
import { Heading, Screen } from '../../ui/layout';
import { ListTabs } from '../../ui/ListTabs';
import { EmptyState, Tag } from '../../ui/parts';
import { LIMIT_TAG, PLANS_PATH, planDate, planPath, usePlanReports } from '../../ui/plans';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';

export function Plans() {
  const reports = usePlanReports();
  return (
    <Screen
      title="Feiras planejadas"
      nav
      header={
        <>
          <Heading
            title="Lista"
            subtitle={reports.length ? plural(reports.length, 'feira aberta', 'feiras abertas') : null}
          />
          <Link to={`${PLANS_PATH}/nova`} aria-label="Nova feira" className={styles.roundPrimary}>
            <Plus aria-hidden />
          </Link>
        </>
      }
    >
      <ListTabs current="planned" />
      {!reports.length ? (
        <EmptyState
          title="Nenhuma feira planejada"
          text="Junte receitas e itens de um dia, semana ou mês e veja quanto deve custar."
        >
          <Link to={`${PLANS_PATH}/nova`} className={styles.primary}>
            Planejar uma feira
          </Link>
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map(({ plan, buying, cents, unpriced, limit, overdue }) => (
            <li key={plan.id}>
              <Link
                to={planPath(plan)}
                data-testid="plan-card"
                className={`${styles.card} flex flex-col gap-1`}
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-display min-w-0 text-lg font-semibold wrap-anywhere">
                    {plan.name}
                  </strong>
                  <span className="flex gap-1.5">
                    {overdue && <Tag tone="berry">Atrasada</Tag>}
                    {limit !== 'none' && <Tag tone={LIMIT_TAG[limit].tone}>{LIMIT_TAG[limit].text}</Tag>}
                  </span>
                </span>
                <span className="text-muted text-xs">
                  {planDate(plan)}
                  {' · '}
                  {buying.length ? `${buying.length} para comprar` : 'nada para comprar'}
                </span>
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-2xl">
                    {!cents && unpriced ? '—' : formatMoney(cents)}
                  </span>
                  {plan.limitCents !== null && (
                    <span className="text-muted text-xs">de {formatMoney(plan.limitCents)}</span>
                  )}
                </span>
                {unpriced > 0 && (
                  <span className="text-muted text-xs">
                    {plural(unpriced, 'item sem preço', 'itens sem preço')} fora do valor
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
