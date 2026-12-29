import { newId } from '../../data/id';
import { shortDate } from '../../domain/dates';
import { reopenPlan, repeatPlan } from '../../domain/plans';
import { purchases } from '../../domain/prices';
import type { Plan } from '../../domain/types';
import { useNavigate } from 'react-router';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { PLANS_PATH, planPath } from '../../ui/plans';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { useToast } from '../../ui/toastContext';
import { useActions } from '../../ui/useActions';
import { Comparison } from './Comparison';

export function DonePlan({ plan }: { plan: Plan }) {
  const session = useSession();
  const actions = useActions();
  const toast = useToast();
  const purchase = purchases(session.store.all('prices')).find((p) => p.id === plan.purchaseId);
  const navigate = useNavigate();

  function repeat() {
    try {
      const made = repeatPlan(plan, session.store.all('plans'), session.store.all('planEntries'), newId);
      if (actions.record({ plans: [made.plan], planEntries: made.entries }))
        void navigate(planPath(made.plan), { replace: true });
    } catch (error) {
      toast((error as Error).message);
    }
  }

  return (
    <Screen
      title={plan.name}
      nav
      header={
        <>
          <BackLink to={PLANS_PATH} label="Voltar às feiras" />
          <Heading title={plan.name} subtitle={`Concluída em ${shortDate(plan.doneOn!)}`} />
        </>
      }
    >
      <Comparison forecast={plan.forecastCents} total={purchase?.total ?? null} />
      <button type="button" className={styles.primary} onClick={repeat}>
        Repetir feira
      </button>
      <button
        type="button"
        className={styles.text}
        onClick={() => actions.apply({ plans: [reopenPlan(plan)] }, `Feira "${plan.name}" reaberta.`)}
      >
        Reabrir feira
      </button>
    </Screen>
  );
}
