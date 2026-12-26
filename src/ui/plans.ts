// O que as telas das feiras planejadas têm em comum.
import { weekdayDate } from '../domain/dates';
import { evaluatePlans, type LimitState, type PlanReport } from '../domain/plans';
import type { Plan } from '../domain/types';
import { usePantry } from './recipes';
import { useSession } from './session';
import type { Tone } from './styles';

export const PLANS_PATH = '/lista/feiras';
export const planPath = (plan: Plan) => `${PLANS_PATH}/${encodeURIComponent(plan.id)}`;

export function usePlanReports(): PlanReport[] {
  const session = useSession();
  const pantry = usePantry();
  return evaluatePlans(
    session.store.all('plans'),
    session.store.all('planEntries'),
    session.store.all('recipes'),
    pantry,
  );
}

export const planDate = (plan: Plan) => (plan.plannedOn ? weekdayDate(plan.plannedOn) : 'Sem data');

export const LIMIT_TAG: Record<Exclude<LimitState, 'none'>, { text: string; tone: Tone }> = {
  within: { text: 'Dentro do limite', tone: 'sage' },
  maybe: { text: 'Pode passar', tone: 'honey' },
  over: { text: 'Acima do limite', tone: 'berry' },
};
