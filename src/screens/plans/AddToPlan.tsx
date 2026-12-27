import { useState } from 'react';
import { Link } from 'react-router';
import { newId } from '../../data/id';
import { setPlanRecipe } from '../../domain/plans';
import type { Recipe } from '../../domain/types';
import { Segmented, Tag } from '../../ui/parts';
import { PLANS_PATH, planDate, usePlanReports } from '../../ui/plans';
import { SCALES } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { Sheet } from '../../ui/Sheet';
import { styles } from '../../ui/styles';
import { useActions } from '../../ui/useActions';

/** O atalho da receita: escolher em qual feira ela entra. */
export function AddToPlan({
  recipe,
  initialScale,
  onClose,
}: {
  recipe: Recipe;
  initialScale: string;
  onClose: () => void;
}) {
  const session = useSession();
  const actions = useActions();
  const plans = usePlanReports().map((r) => r.plan);
  const entries = session.store.all('planEntries');
  const [chosen, setChosen] = useState(plans[0]?.id ?? '');
  const [scale, setScale] = useState(initialScale);
  const plan = plans.find((p) => p.id === chosen);
  const has = (planId: string) =>
    entries.some((e) => !e.deletedAt && e.planId === planId && e.recipeId === recipe.id);

  function add() {
    if (!plan) return;
    const changes = setPlanRecipe(plan, recipe, Number(scale), entries, { id: newId() });
    if (actions.apply({ planEntries: changes }, `${recipe.name} entrou em "${plan.name}".`)) onClose();
  }

  return (
    <Sheet title="Adicionar a uma feira" onClose={onClose}>
      {!plan ? (
        <>
          <p className="text-muted">Você não tem nenhuma feira aberta.</p>
          <Link to={`${PLANS_PATH}/nova`} className={styles.primary}>
            Planejar uma feira
          </Link>
        </>
      ) : (
        <>
          <ul className="flex max-h-[38dvh] flex-col gap-2 overflow-y-auto">
            {plans.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={chosen === p.id}
                  onClick={() => setChosen(p.id)}
                  className="bg-surface aria-pressed:border-ink flex min-h-14 w-full items-center justify-between gap-2 rounded-3xl border-2 border-transparent px-4 py-2 text-left"
                >
                  <span className="flex min-w-0 flex-col wrap-anywhere">
                    <strong>{p.name}</strong>
                    <span className="text-muted text-sm">{planDate(p)}</span>
                  </span>
                  {has(p.id) && <Tag tone="honey">Já tem esta receita</Tag>}
                </button>
              </li>
            ))}
          </ul>
          <Segmented label="Quantidade na feira" options={SCALES} value={scale} onChange={setScale} />
          <button type="button" className={styles.primary} onClick={add}>
            {has(plan.id) ? 'Salvar quantidade' : 'Adicionar à feira'}
          </button>
        </>
      )}
    </Sheet>
  );
}
