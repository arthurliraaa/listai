import { shortDate } from '../../domain/dates';
import { reopenPlan } from '../../domain/plans';
import { purchases } from '../../domain/prices';
import type { Plan } from '../../domain/types';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { PLANS_PATH } from '../../ui/plans';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { useActions } from '../../ui/useActions';
import { Comparison } from './Comparison';

export function DonePlan({ plan }: { plan: Plan }) {
  const session = useSession();
  const actions = useActions();
  const purchase = purchases(session.store.all('prices')).find((p) => p.id === plan.purchaseId);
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
