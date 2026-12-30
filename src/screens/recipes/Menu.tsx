// Cardápio da semana: receitas em cada dia, que viram uma feira planejada.
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { newId } from '../../data/id';
import { addDays, isoDate, shortDate, weekdayDate } from '../../domain/dates';
import { remove } from '../../domain/items';
import { MENU_DAYS, createMeal, findMenuPlan, menuDays, menuPlan } from '../../domain/menu';
import { createRecipe } from '../../domain/recipes';
import type { Recipe } from '../../domain/types';
import { useDishes } from '../../ui/eat';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { planPath } from '../../ui/plans';
import { recipePath } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { useToast } from '../../ui/toastContext';
import { useActions } from '../../ui/useActions';

/** Primeiro o que aproveita o que vence, depois o que dá para fazer, depois as outras receitas da casa. */
function useOptions() {
  const session = useSession();
  const { now, almost } = useDishes();
  const dishes = [...now, ...almost];
  const shown = new Set(dishes.map((d) => d.recipe.id));
  const others = session.store
    .all('recipes')
    .filter((r) => !r.deletedAt && !shown.has(r.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return [
    ...dishes.map(({ recipe, idea, expiring, missing }) => ({
      recipe,
      idea,
      hint: expiring[0]
        ? `usa ${expiring[0].item.name.toLocaleLowerCase('pt-BR')}`
        : missing.length
          ? `faltam ${missing.length}`
          : 'tem tudo',
    })),
    ...others.map((recipe) => ({ recipe, idea: false, hint: '' })),
  ];
}

export function Menu() {
  const session = useSession();
  const actions = useActions();
  const toast = useToast();
  const navigate = useNavigate();
  const options = useOptions();
  const [week, setWeek] = useState(0);
  const [picking, setPicking] = useState<string | null>(null);
  const today = isoDate();
  const from = addDays(today, week * MENU_DAYS);
  const days = menuDays(session.store.all('meals'), session.store.all('recipes'), from);
  const plan = findMenuPlan(days, session.store.all('plans'));
  const empty = days.every((d) => !d.meals.length);

  function choose(day: string, recipe: Recipe, idea: boolean) {
    const own = idea
      ? createRecipe(
          {
            name: recipe.name,
            servings: recipe.servings,
            ingredients: recipe.ingredients,
            steps: recipe.steps,
          },
          { id: newId() },
        )
      : recipe;
    const ok = actions.apply(
      { ...(idea && { recipes: [own] }), meals: [createMeal(own, day, { id: newId() })] },
      `${recipe.name} em ${weekdayDate(day)}`,
    );
    if (ok) setPicking(null);
  }

  function generate() {
    try {
      const changes = menuPlan(days, session.store.all('plans'), session.store.all('planEntries'), newId);
      if (!actions.apply(changes, plan ? 'Feira atualizada.' : 'Feira criada.')) return;
      if (!plan) session.track('criou_feira');
      void navigate(planPath(changes.plans[0]!));
    } catch (e) {
      toast((e as Error).message);
    }
  }

  return (
    <Screen
      title="Cardápio"
      nav
      header={
        <>
          <BackLink to="/receitas" label="Voltar às receitas" />
          <Heading
            title="Cardápio"
            subtitle={`${shortDate(from)} a ${shortDate(addDays(from, MENU_DAYS - 1))}`}
          />
          <button
            type="button"
            aria-label="Semana anterior"
            disabled={week === 0}
            className={`${styles.round} disabled:opacity-40`}
            onClick={() => setWeek(week - 1)}
          >
            <ChevronLeft aria-hidden size={22} />
          </button>
          <button
            type="button"
            aria-label="Próxima semana"
            className={styles.round}
            onClick={() => setWeek(week + 1)}
          >
            <ChevronRight aria-hidden size={22} />
          </button>
        </>
      }
      footer={
        !empty && (
          <div className="flex flex-col px-5.5 pt-1.5 pb-1">
            <button type="button" className={styles.primary} onClick={generate}>
              {plan ? 'Atualizar a feira deste cardápio' : 'Gerar a feira deste cardápio'}
            </button>
          </div>
        )
      }
    >
      {empty && (
        <p className="text-muted text-sm">
          Escolha o que fazer em cada dia. Depois, o app soma os ingredientes, desconta o que há em casa e
          monta a feira.
        </p>
      )}
      <ul className="flex flex-col gap-2.5">
        {days.map(({ day, meals }) => (
          <li key={day} data-testid="menu-day" className={`${styles.card} flex flex-col gap-1 py-2.5!`}>
            <div className="flex min-h-11 items-center justify-between gap-2">
              <strong className="text-sm">{day === today ? 'Hoje' : weekdayDate(day)}</strong>
              <button
                type="button"
                aria-expanded={picking === day}
                aria-label={`Escolher receita para ${day === today ? 'hoje' : weekdayDate(day)}`}
                className={`${styles.text} -mr-3`}
                onClick={() => setPicking(picking === day ? null : day)}
              >
                {picking === day ? 'Fechar' : '+ Receita'}
              </button>
            </div>
            {meals.map(({ meal, recipe }) => (
              <div key={meal.id} className="flex min-h-11 items-center justify-between gap-2">
                <Link to={recipePath(recipe)} className="font-display min-w-0 text-lg wrap-anywhere">
                  {recipe.name}
                </Link>
                <button
                  type="button"
                  aria-label={`Tirar ${recipe.name}`}
                  className="text-muted -mr-2.5 flex size-11 shrink-0 items-center justify-center"
                  onClick={() => actions.apply({ meals: [remove(meal)] }, `${recipe.name} saiu do cardápio.`)}
                >
                  <X aria-hidden size={18} />
                </button>
              </div>
            ))}
            {picking === day && (
              <ul className="border-line max-h-72 overflow-y-auto border-t">
                {options.map(({ recipe, idea, hint }) => (
                  <li key={recipe.id} className="border-line border-b last:border-b-0">
                    <button
                      type="button"
                      className="flex min-h-12 w-full items-center justify-between gap-3 text-left text-sm"
                      onClick={() => choose(day, recipe, idea)}
                    >
                      <strong className="min-w-0 wrap-anywhere">{recipe.name}</strong>
                      <span className="text-muted shrink-0">{hint}</span>
                    </button>
                  </li>
                ))}
                {!options.length && (
                  <li className="py-2 text-sm">
                    <Link to="/receitas/nova" className="text-accent font-extrabold">
                      Guarde uma receita para começar
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Screen>
  );
}
