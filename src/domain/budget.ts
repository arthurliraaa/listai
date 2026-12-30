// Limite de gasto do mês, um só para a casa. Passar dele só avisa.
import { stamp } from './items';
import { parsePrice } from './money';
import type { Budget } from './types';

/** Se duas pessoas criaram ao mesmo tempo, vale o mais recente. */
const latest = (budgets: Budget[]): Budget | undefined =>
  budgets.filter((b) => !b.deletedAt).sort((a, b) => b.changedAt.localeCompare(a.changedAt))[0];

export const currentBudget = (budgets: Budget[]): number | null => latest(budgets)?.limitCents ?? null;

/** Vazio tira o limite. */
export function setBudget(
  budgets: Budget[],
  text: string,
  { id, now = Date.now() }: { id: string; now?: number },
): Budget {
  const limitCents = text.trim() ? parsePrice(text) : null;
  if (text.trim() && !limitCents) throw new Error('Limite inválido. Use um valor como 800,00.');
  const old = latest(budgets);
  return {
    id: old?.id ?? id,
    limitCents,
    deletedAt: null,
    changedAt: stamp(old?.changedAt ?? null, now),
  };
}
