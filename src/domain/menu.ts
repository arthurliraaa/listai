// Cardápio da semana: receitas em dias, que viram uma feira planejada.
import { addDays, isValidDate, shortDate } from './dates';
import { remove, stamp } from './items';
import { createPlan, planEntry } from './plans';
import type { Meal, Plan, PlanEntry, Recipe } from './types';

export const MENU_DAYS = 7;

export function createMeal(
  recipe: Recipe,
  day: string,
  { id, now = Date.now() }: { id: string; now?: number },
): Meal {
  if (!isValidDate(day)) throw new Error('Data inválida.');
  return { id, day, recipeId: recipe.id, deletedAt: null, changedAt: stamp(null, now) };
}

export interface MenuDay {
  day: string;
  meals: { meal: Meal; recipe: Recipe }[];
}

/** Sete dias a partir de `from`. Receita excluída some do cardápio. */
export function menuDays(meals: Meal[], recipes: Recipe[], from: string): MenuDay[] {
  const byId = new Map(recipes.filter((r) => !r.deletedAt).map((r) => [r.id, r]));
  return Array.from({ length: MENU_DAYS }, (_, i) => {
    const day = addDays(from, i);
    return {
      day,
      meals: meals
        .filter((m) => !m.deletedAt && m.day === day)
        .flatMap((meal) => {
          const recipe = byId.get(meal.recipeId);
          return recipe ? [{ meal, recipe }] : [];
        })
        .sort((a, b) => a.recipe.name.localeCompare(b.recipe.name, 'pt-BR')),
    };
  });
}

export const menuPlanName = (days: MenuDay[]) =>
  `Cardápio ${shortDate(days[0]!.day)} a ${shortDate(days.at(-1)!.day)}`;

export const findMenuPlan = (days: MenuDay[], plans: Plan[]) =>
  plans.find((p) => !p.deletedAt && !p.doneOn && p.name === menuPlanName(days)) ?? null;

/** A feira do cardápio. Se já existe uma aberta destes dias, troca só as receitas; os avulsos ficam. */
export function menuPlan(
  days: MenuDay[],
  plans: Plan[],
  entries: PlanEntry[],
  newId: () => string,
  now = Date.now(),
): { plans: Plan[]; planEntries: PlanEntry[] } {
  const times = new Map<string, number>();
  for (const { recipe } of days.flatMap((d) => d.meals))
    times.set(recipe.id, (times.get(recipe.id) ?? 0) + 1);
  if (!times.size) throw new Error('Escolha ao menos uma receita para gerar a feira.');

  const old = findMenuPlan(days, plans);
  const plan: Plan = old
    ? { ...old, changedAt: stamp(old.changedAt, now) }
    : createPlan({ name: menuPlanName(days), plannedOn: days[0]!.day }, { id: newId(), now });
  const before = entries.filter((e) => !e.deletedAt && e.planId === plan.id && e.kind === 'recipe');
  const used = new Set<string>();
  const kept = [...times].map(([recipeId, count]) => {
    const current = before.find((e) => e.recipeId === recipeId);
    if (!current) return planEntry(plan, { kind: 'recipe', recipeId, times: count }, { id: newId(), now });
    used.add(current.id);
    return { ...current, times: count, changedAt: stamp(current.changedAt, now) };
  });
  const gone = before.filter((e) => !used.has(e.id)).map((e) => remove(e, now));
  return { plans: [plan], planEntries: [...gone, ...kept] };
}
