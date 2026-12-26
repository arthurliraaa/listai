import { X } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { remove } from '../../domain/items';
import { formatMoney } from '../../domain/money';
import type { PlanLine, PlanReport } from '../../domain/plans';
import type { PlanEntry } from '../../domain/types';
import { formatMeasure } from '../../domain/units';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { EmptyState, itemPath } from '../../ui/parts';
import { PLANS_PATH, planDate, planPath, usePlanReports } from '../../ui/plans';
import { lineDetail, lineTag } from '../../ui/recipeText';
import { SCALES } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { styles, tones } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { useActions } from '../../ui/useActions';
import { AddItem } from './AddItem';
import { AddRecipe } from './AddRecipe';
import { ConcludeSheet } from './ConcludeSheet';
import { DonePlan } from './DonePlan';
import { ListBox } from './ListBox';

const scaleName = (times: number | null) => SCALES.find((s) => s.id === String(times))?.name ?? '';

function Line({ line }: { line: PlanLine }) {
  const tag = lineTag(line);
  const buying = line.state === 'missing' || line.state === 'short';
  const detail = line.units ? `comprar ${plural(line.units, 'unidade', 'unidades')}` : lineDetail(line);
  const name = (
    <>
      <strong>{line.name}</strong>
      <span className="text-muted text-xs">{detail}</span>
      <span className="text-muted text-xs">para {line.sources.join(', ')}</span>
    </>
  );
  return (
    <li
      data-testid="plan-line"
      className="border-line flex min-h-14 items-center justify-between gap-2.5 border-b py-1.5 last:border-b-0"
    >
      {line.item ? (
        <Link to={itemPath(line.item)} className="flex min-w-0 flex-col wrap-anywhere">
          {name}
        </Link>
      ) : (
        <span className="flex min-w-0 flex-col wrap-anywhere">{name}</span>
      )}
      <span className="flex max-w-32 shrink-0 flex-col items-end gap-1 text-right">
        <span
          className={`rounded-2xl px-2 py-1.5 text-center text-xs font-extrabold ${
            tag.tone ? tones[tag.tone] : 'text-muted'
          }`}
        >
          {tag.text}
        </span>
        {buying && (
          <span className="text-muted text-xs">
            {[
              line.purchase?.label,
              line.purchase?.cents != null ? formatMoney(line.purchase.cents) : 'sem preço',
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </span>
    </li>
  );
}

function Lines({ title, lines }: { title: string; lines: PlanLine[] }) {
  if (!lines.length) return null;
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {lines.map((line, i) => (
          <Line key={i} line={line} />
        ))}
      </ul>
    </section>
  );
}

function Forecast({ report }: { report: PlanReport }) {
  const { plan, cents, unpriced, limit } = report;
  const max = plan.limitCents;
  return (
    <>
      <section
        aria-label="Previsão da feira"
        className="bg-fill text-on-fill flex flex-col gap-1.5 rounded-[32px] px-5.5 py-4"
      >
        <span className="text-xs font-bold">{unpriced ? 'Previsão (no mínimo)' : 'Previsão'}</span>
        <span className="font-display text-4xl leading-tight" data-testid="plan-total">
          {!cents && unpriced ? '—' : formatMoney(cents)}
        </span>
        {max !== null && (
          <span className="text-xs font-bold">
            Limite {formatMoney(max)}
            {limit === 'within' && cents > 0 && ` · sobram ${formatMoney(max - cents)}`}
          </span>
        )}
        {unpriced > 0 && (
          <span className="text-xs font-semibold">
            {plural(unpriced, 'item sem preço ficou', 'itens sem preço ficaram')} fora do valor.
          </span>
        )}
      </section>
      {max !== null && limit === 'over' && (
        <p className="bg-honey text-honey-ink rounded-[28px] px-5 py-3 font-bold">
          {formatMoney(cents - max)} acima do limite. É só um aviso: você pode comprar mesmo assim.
        </p>
      )}
      {limit === 'maybe' && (
        <p className="bg-honey text-honey-ink rounded-[28px] px-5 py-3 font-bold">
          Pode passar do limite: falta o preço de {plural(unpriced, 'item', 'itens')}.
        </p>
      )}
    </>
  );
}

/** O que a pessoa colocou na feira: receitas (juntas quando repetidas) e avulsos. */
function Contents({ report, onEdit }: { report: PlanReport; onEdit: (recipeId: string) => void }) {
  const session = useSession();
  const actions = useActions();
  const entries = session.store.all('planEntries').filter((e) => e.planId === report.plan.id && !e.deletedAt);
  const groups = new Map<string, PlanEntry[]>();
  for (const e of entries) {
    const key = e.recipeId ?? e.id;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  if (!entries.length)
    return (
      <EmptyState
        title="Feira vazia"
        text="Adicione receitas ou itens avulsos para ver o que comprar e quanto deve custar."
      />
    );

  return (
    <section aria-label="Na feira">
      <h2>Na feira</h2>
      <ul>
        {[...groups].map(([key, group]) => {
          const first = group[0]!;
          const recipe = first.recipeId ? session.store.get('recipes', first.recipeId) : null;
          const alive = recipe && !recipe.deletedAt ? recipe : null;
          const label = first.kind === 'recipe' ? (alive?.name ?? 'Receita excluída') : (first.name ?? '');
          const detail =
            first.kind === 'recipe'
              ? group.map((e) => scaleName(e.times)).join(' + ')
              : group
                  .map((e) => (e.quantity === null ? '1 unidade' : formatMeasure(e.quantity, e.unit)))
                  .join(' + ');
          const text = (
            <>
              <strong>{label}</strong>
              <span className="text-muted text-xs">{detail}</span>
            </>
          );
          return (
            <li
              key={key}
              data-testid="plan-entry"
              className="border-line flex min-h-14 items-center justify-between gap-2 border-b last:border-b-0"
            >
              {alive ? (
                <button
                  type="button"
                  className="flex min-h-12 min-w-0 flex-1 flex-col justify-center text-left wrap-anywhere"
                  onClick={() => onEdit(alive.id)}
                >
                  {text}
                </button>
              ) : (
                <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">{text}</span>
              )}
              <button
                type="button"
                aria-label={`Tirar ${label} da feira`}
                className="text-muted flex size-11 shrink-0 items-center justify-center"
                onClick={() =>
                  actions.apply({ planEntries: group.map((e) => remove(e)) }, `${label} saiu da feira.`)
                }
              >
                <X aria-hidden size={18} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PlanDetail() {
  const { id = '' } = useParams();
  const report = usePlanReports().find((r) => r.plan.id === id);
  const stored = useSession().store.get('plans', id);
  const [sheet, setSheet] = useState<{ kind: 'recipe' | 'item' | 'done'; recipeId?: string } | null>(null);

  if (stored && !stored.deletedAt && stored.doneOn) return <DonePlan plan={stored} />;

  if (!report)
    return (
      <Screen
        title="Feira"
        nav
        header={
          <>
            <BackLink to={PLANS_PATH} label="Voltar às feiras" />
            <Heading title="Feira" />
          </>
        }
      >
        <EmptyState title="Feira não encontrada" text="Ela pode ter sido excluída por alguém da casa." />
      </Screen>
    );

  const { plan, lines, overdue, repeated, takenBy } = report;
  const of = (...states: PlanLine['state'][]) => lines.filter((l) => states.includes(l.state));
  const close = () => setSheet(null);

  return (
    <Screen
      title={plan.name}
      header={
        <>
          <BackLink to={PLANS_PATH} label="Voltar às feiras" />
          <span className="flex-1" />
          <Link
            to={`${planPath(plan)}/editar`}
            className="bg-surface shadow-soft flex h-11.5 items-center rounded-full px-4.5 text-sm font-bold"
          >
            Editar
          </Link>
        </>
      }
      footer={
        <div className="grid grid-cols-2 gap-2 px-5.5 pt-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
          <button type="button" className={styles.primary} onClick={() => setSheet({ kind: 'recipe' })}>
            Adicionar receita
          </button>
          <button type="button" className={styles.primary} onClick={() => setSheet({ kind: 'item' })}>
            Adicionar avulso
          </button>
        </div>
      }
    >
      <div className="flex min-w-0 flex-col wrap-anywhere">
        <h1 className="text-3xl">{plan.name}</h1>
        <span className="text-muted text-xs">{planDate(plan)}</span>
      </div>
      {overdue && (
        <p className="bg-berry text-berry-ink rounded-[28px] px-5 py-3 font-bold">
          A data passou. Mude a data em "Editar" se a compra ainda vai acontecer.
        </p>
      )}
      <Forecast report={report} />
      <ListBox report={report} />
      {takenBy.length > 0 && (
        <p className="text-muted text-[13px]">
          Considera o que {takenBy.map((n) => `"${n}"`).join(' e ')} já usa do que há em casa.
        </p>
      )}
      {repeated.length > 0 && (
        <p className="text-muted text-[13px]">
          {repeated.join(', ')} entrou duas vezes; as quantidades somam.
        </p>
      )}
      <Contents report={report} onEdit={(recipeId) => setSheet({ kind: 'recipe', recipeId })} />
      <Lines title="Comprar" lines={of('missing', 'short')} />
      <Lines title="Conferir em casa" lines={of('check')} />
      <Lines title="Já tem em casa" lines={of('have', 'free')} />
      <button type="button" className={styles.text} onClick={() => setSheet({ kind: 'done' })}>
        Concluir feira
      </button>
      {sheet?.kind === 'recipe' && <AddRecipe plan={plan} initial={sheet.recipeId} onClose={close} />}
      {sheet?.kind === 'item' && <AddItem plan={plan} onClose={close} />}
      {sheet?.kind === 'done' && <ConcludeSheet report={report} onClose={close} />}
    </Screen>
  );
}
