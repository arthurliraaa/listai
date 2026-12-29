import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { newId } from '../../data/id';
import { remove } from '../../domain/items';
import { formatMoney } from '../../domain/money';
import {
  PLAN_NAME_MAX,
  assertFreeName,
  createPlan,
  releasePlan,
  renameInList,
  updatePlan,
} from '../../domain/plans';
import type { Item, Plan } from '../../domain/types';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { Field } from '../../ui/parts';
import { PLANS_PATH, planPath } from '../../ui/plans';
import { useSession } from '../../ui/session';
import { useLeave } from '../../ui/useLeave';
import { styles } from '../../ui/styles';
import { useActions } from '../../ui/useActions';

function Form({ initial }: { initial?: Plan }) {
  const session = useSession();
  const actions = useActions();
  const navigate = useNavigate();
  const leave = useLeave();
  const [name, setName] = useState(initial?.name ?? '');
  const [plannedOn, setPlannedOn] = useState(initial?.plannedOn ?? '');
  const [limit, setLimit] = useState(
    initial?.limitCents ? formatMoney(initial.limitCents).replace(/^R\$\s*/, '') : '',
  );
  const [error, setError] = useState('');
  const title = initial ? 'Editar feira' : 'Nova feira';

  function save(event: FormEvent) {
    event.preventDefault();
    try {
      const input = { name, plannedOn, limit };
      let saved: Plan;
      let items: Item[] = [];
      if (initial) {
        const current = session.store.get('plans', initial.id);
        if (!current || current.deletedAt) throw new Error('Esta feira foi excluída por alguém da casa.');
        saved = updatePlan(current, input);
        items = renameInList(current, saved, session.store.all('items'));
      } else saved = createPlan(input, { id: newId() });
      assertFreeName(saved, session.store.all('plans'));
      if (!actions.record({ plans: [saved], items })) return;
      if (!initial) session.track('criou_feira');
      leave(planPath(saved), Boolean(initial));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function discard(plan: Plan) {
    const entries = session.store.all('planEntries').filter((e) => e.planId === plan.id && !e.deletedAt);
    const ok = actions.apply(
      {
        plans: [remove(plan)],
        planEntries: entries.map((e) => remove(e)),
        items: releasePlan(plan, session.store.all('items')),
      },
      `Feira "${plan.name}" excluída.`,
    );
    if (ok) void navigate(PLANS_PATH, { replace: true });
  }

  return (
    <Screen
      title={title}
      header={
        <>
          <BackLink to={initial ? planPath(initial) : PLANS_PATH} label="Voltar" />
          <Heading title={title} />
        </>
      }
    >
      <form noValidate className="flex flex-col gap-3.5" onSubmit={save}>
        <Field label="Nome da feira" htmlFor="plan-name">
          <input
            id="plan-name"
            className={styles.input}
            maxLength={PLAN_NAME_MAX}
            autoComplete="off"
            placeholder="Ex.: Feira da semana"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Data prevista da compra (opcional)" htmlFor="plan-date">
          <input
            id="plan-date"
            type="date"
            className={styles.input}
            value={plannedOn}
            onChange={(e) => setPlannedOn(e.target.value)}
          />
        </Field>
        <Field label="Limite em reais (opcional)" htmlFor="plan-limit">
          <input
            id="plan-limit"
            className={styles.input}
            inputMode="decimal"
            autoComplete="off"
            placeholder="Ex.: 150,00"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </Field>
        <p className="text-muted text-sm">
          Passar do limite só avisa. A feira com data mais próxima usa primeiro o que há em casa.
        </p>
        {error && (
          <p role="alert" className="text-berry-ink font-bold">
            {error}
          </p>
        )}
        <button type="submit" className={styles.primary}>
          {initial ? 'Salvar' : 'Criar feira'}
        </button>
        {initial && (
          <button type="button" className={styles.textDanger} onClick={() => discard(initial)}>
            Excluir feira
          </button>
        )}
      </form>
    </Screen>
  );
}

export const NewPlan = () => <Form />;

export function EditPlan() {
  const { id = '' } = useParams();
  const plan = useSession().store.get('plans', id);
  return plan && !plan.deletedAt ? <Form key={plan.id} initial={plan} /> : <Form />;
}
