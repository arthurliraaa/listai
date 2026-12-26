import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { formatMoney } from '../../domain/money';
import { Tag } from '../../ui/parts';
import { LIMIT_TAG, planDate, planPath, usePlanReports } from '../../ui/plans';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';

/** Resumo no Início da feira planejada mais próxima. */
export function NextPlan() {
  const [next, ...others] = usePlanReports();
  if (!next) return null;
  const { plan, buying, cents, unpriced, limit, overdue } = next;
  return (
    <Link
      to={planPath(plan)}
      data-testid="next-plan"
      className={`${styles.card} flex items-center justify-between gap-3`}
    >
      <span className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
        <span className="text-muted text-xs">
          Feira planejada · {planDate(plan)}
          {others.length > 0 && ` · e mais ${others.length}`}
        </span>
        <strong className="font-display text-xl font-semibold">{plan.name}</strong>
        <span className="text-muted text-[13px]">
          {buying.length
            ? plural(buying.length, 'item para comprar', 'itens para comprar')
            : 'nada para comprar'}
          {cents > 0 && ` · ${unpriced ? 'a partir de ' : ''}${formatMoney(cents)}`}
        </span>
        <span className="flex flex-wrap gap-1.5">
          {overdue && <Tag tone="berry">Atrasada</Tag>}
          {limit === 'over' && <Tag tone="berry">{LIMIT_TAG.over.text}</Tag>}
        </span>
      </span>
      <ArrowRight aria-hidden size={20} className="shrink-0" />
    </Link>
  );
}
