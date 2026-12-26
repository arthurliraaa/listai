import { useState } from 'react';
import { Link } from 'react-router';
import { newId } from '../../data/id';
import { normalize } from '../../domain/catalog';
import { remove } from '../../domain/items';
import { planRecipe } from '../../domain/plans';
import { checkRecipe, summary } from '../../domain/recipes';
import type { Plan, Recipe } from '../../domain/types';
import { Segmented, Tag } from '../../ui/parts';
import { SCALES, usePantry } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { Sheet } from '../../ui/Sheet';
import { styles } from '../../ui/styles';
import { useActions } from '../../ui/useActions';

export function AddRecipe({
  plan,
  initial,
  onClose,
}: {
  plan: Plan;
  /** Receita já escolhida, para trocar a quantidade. */
  initial?: string;
  onClose: () => void;
}) {
  const session = useSession();
  const actions = useActions();
  const pantry = usePantry();
  const entries = session.store.all('planEntries').filter((e) => e.planId === plan.id && !e.deletedAt);
  const timesOf = (id: string) => entries.find((e) => e.recipeId === id)?.times;
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState(initial ?? '');
  const [scale, setScale] = useState(String(timesOf(initial ?? '') ?? 1));
  const recipes = session.store
    .all('recipes')
    .filter((r) => !r.deletedAt)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const shown = recipes.filter((r) => normalize(r.name).includes(normalize(query)));
  const recipe = recipes.find((r) => r.id === chosen);

  function pick(next: Recipe) {
    setChosen(next.id);
    setScale(String(timesOf(next.id) ?? 1));
  }

  function save(picked: Recipe) {
    const made = planRecipe(plan, picked, Number(scale), entries, { id: newId() });
    // Se duas pessoas adicionaram a mesma receita, escolher a quantidade junta as duas.
    const extra = entries.filter((e) => e.recipeId === picked.id && e.id !== made.id).map((e) => remove(e));
    if (actions.record({ planEntries: [made, ...extra] })) onClose();
  }

  return (
    <Sheet title="Adicionar receita" onClose={onClose}>
      {!recipes.length ? (
        <>
          <p className="text-muted">Você ainda não tem receitas salvas.</p>
          <Link to="/receitas/nova" className={styles.primary}>
            Criar receita
          </Link>
        </>
      ) : (
        <>
          {recipes.length > 5 && (
            <input
              type="search"
              className={styles.input}
              aria-label="Buscar receita"
              placeholder="Buscar receita"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          <ul className="flex max-h-[38dvh] flex-col gap-2 overflow-y-auto">
            {shown.map((r) => {
              const missing = summary(checkRecipe(r, 1, pantry)).buying.length;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={chosen === r.id}
                    onClick={() => pick(r)}
                    className="bg-surface aria-pressed:border-ink flex min-h-14 w-full items-center justify-between gap-2 rounded-3xl border-2 border-transparent px-4 text-left"
                  >
                    <strong className="min-w-0 wrap-anywhere">{r.name}</strong>
                    {timesOf(r.id) ? (
                      <Tag tone="honey">Já está na feira</Tag>
                    ) : missing ? (
                      <Tag tone="berry">{missing === 1 ? 'Falta 1' : `Faltam ${missing}`}</Tag>
                    ) : (
                      <Tag tone="sage">Tem tudo</Tag>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {!shown.length && <p className="text-muted text-center">Nada encontrado.</p>}
          {recipe && (
            <>
              <Segmented label="Quantidade da receita" options={SCALES} value={scale} onChange={setScale} />
              <button type="button" className={styles.primary} onClick={() => save(recipe)}>
                {timesOf(recipe.id) ? 'Salvar quantidade' : 'Adicionar à feira'}
              </button>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
