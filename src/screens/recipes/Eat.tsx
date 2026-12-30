// "O que tem pra comer?": pratos possíveis com o que há em casa.
import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { newId } from '../../data/id';
import type { Dish } from '../../domain/eat';
import { isoDate } from '../../domain/dates';
import { createMeal } from '../../domain/menu';
import { addMissingToList, alreadyListed, createRecipe } from '../../domain/recipes';
import type { Recipe } from '../../domain/types';
import { Blob } from '../../ui/Art';
import { useDishes } from '../../ui/eat';
import { BackLink, Heading, Screen } from '../../ui/layout';
import { EmptyState, Tag } from '../../ui/parts';
import { recipeArt, recipePath } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';
import { useActions } from '../../ui/useActions';

const names = (list: { name: string }[]) =>
  [...new Set(list.map((l) => l.name.toLocaleLowerCase('pt-BR')))].join(', ');

function DishCard({ dish }: { dish: Dish }) {
  const { recipe, idea, lines, missing, check, expiring } = dish;
  const session = useSession();
  const actions = useActions();
  const today = isoDate();
  const listed = missing.length > 0 && alreadyListed(recipe, lines);
  const planned = session.store
    .all('meals')
    .some((m) => !m.deletedAt && m.day === today && m.recipeId === recipe.id);
  const first = expiring[0];

  const saved = (): Recipe =>
    idea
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

  function send() {
    const items = addMissingToList(recipe, lines, { newId });
    actions.apply({ items }, `${plural(items.length, 'item entrou', 'itens entraram')} na lista de compras.`);
  }
  function cookToday() {
    const own = saved();
    actions.apply(
      { ...(idea && { recipes: [own] }), meals: [createMeal(own, today, { id: newId() })] },
      `${recipe.name} no cardápio de hoje.`,
    );
  }

  const title = (
    <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
      <strong className="font-display text-lg font-semibold">{recipe.name}</strong>
      <span className="text-muted text-sm">
        {[idea ? 'Ideia do Listaí' : 'Receita da casa', recipe.servings].filter(Boolean).join(' · ')}
      </span>
    </span>
  );
  return (
    <li className={`${styles.card} flex flex-col gap-2`} data-testid="dish">
      {idea ? (
        <div className="flex items-center gap-3">
          <Blob name={recipeArt(recipe)} size={40} />
          {title}
        </div>
      ) : (
        <Link to={recipePath(recipe)} className="flex items-center gap-3">
          <Blob name={recipeArt(recipe)} size={40} />
          {title}
        </Link>
      )}
      {first && (
        <span className="self-start">
          <Tag tone="honey">
            Usa {first.item.name.toLocaleLowerCase('pt-BR')}: {first.expiry.long.toLocaleLowerCase('pt-BR')}
          </Tag>
        </span>
      )}
      {missing.length > 0 && (
        <p className="text-sm">
          <strong className="text-berry-ink">{missing.length > 1 ? 'Faltam' : 'Falta'}:</strong>{' '}
          {names(missing)}
        </p>
      )}
      {check.length > 0 && <p className="text-muted text-sm">Confira se há o suficiente: {names(check)}</p>}
      {idea && (
        <details>
          <summary className="text-accent min-h-11 cursor-pointer content-center text-sm font-extrabold">
            Como fazer
          </summary>
          <p className="text-muted text-sm">
            {recipe.ingredients
              .map((i) =>
                [i.quantity?.toLocaleString('pt-BR'), i.unit !== 'un' && i.unit, i.name]
                  .filter(Boolean)
                  .join(' '),
              )
              .join(', ')}
          </p>
          <p className="mt-1.5 text-sm">{recipe.steps}</p>
        </details>
      )}
      <div className="flex flex-wrap gap-2">
        {missing.length > 0 && (
          <button
            type="button"
            disabled={listed}
            onClick={send}
            className="press bg-fill text-on-fill disabled:bg-sage disabled:text-sage-ink min-h-11 flex-1 rounded-full px-4 text-sm font-extrabold"
          >
            {listed ? 'Já está na lista' : 'Pôr na lista'}
          </button>
        )}
        <button
          type="button"
          disabled={planned}
          onClick={cookToday}
          className="press border-edge disabled:text-muted min-h-11 flex-1 rounded-full border px-4 text-sm font-extrabold"
        >
          {planned ? 'No cardápio de hoje' : 'Fazer hoje'}
        </button>
      </div>
    </li>
  );
}

const FIRST = 4;

function Group({ title, dishes }: { title: string; dishes: Dish[] }) {
  const [all, setAll] = useState(false);
  if (!dishes.length) return null;
  return (
    <section className="flex flex-col gap-2.5" aria-label={title}>
      <h2>{title}</h2>
      <ul className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
        {(all ? dishes : dishes.slice(0, FIRST)).map((d) => (
          <DishCard key={d.recipe.id} dish={d} />
        ))}
      </ul>
      {!all && dishes.length > FIRST && (
        <button type="button" className={styles.text} onClick={() => setAll(true)}>
          Ver mais {dishes.length - FIRST}
        </button>
      )}
    </section>
  );
}

export function Eat() {
  const { now, almost } = useDishes();
  return (
    <Screen
      title="O que tem pra comer?"
      nav
      wide
      header={
        <>
          <BackLink to="/receitas" label="Voltar às receitas" />
          <Heading title="O que tem pra comer?" />
          <Link to="/cardapio" aria-label="Cardápio da semana" className={styles.round}>
            <CalendarDays aria-hidden size={22} />
          </Link>
        </>
      }
    >
      {!now.length && !almost.length ? (
        <EmptyState
          title="Ainda não dá para sugerir"
          text="Cadastre o que há em casa, como arroz, ovos e macarrão, e o app mostra o que dá para fazer."
        >
          <Link to="/novo" className={styles.primary}>
            Adicionar alimento
          </Link>
        </EmptyState>
      ) : (
        <>
          <Group title="Dá para fazer agora" dishes={now} />
          <Group title="Falta pouco" dishes={almost} />
          <p className="text-muted text-sm">
            Primeiro vem o que aproveita alimentos perto de vencer. Sal, óleo e pimenta só contam se estiverem
            marcados como falta.
          </p>
        </>
      )}
    </Screen>
  );
}
