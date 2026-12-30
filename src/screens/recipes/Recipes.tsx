import { CalendarDays, Plus, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { normalize } from '../../domain/catalog';
import { formatMoney } from '../../domain/money';
import { checkRecipe, suggestRecipe, summary } from '../../domain/recipes';
import { Blob } from '../../ui/Art';
import { Heading, Screen } from '../../ui/layout';
import { EmptyState, Tag } from '../../ui/parts';
import { recipeArt, recipePath, usePantry } from '../../ui/recipes';
import { useSession } from '../../ui/session';
import { styles } from '../../ui/styles';
import { plural } from '../../ui/syncText';

export function Recipes() {
  const session = useSession();
  const pantry = usePantry();
  const [query, setQuery] = useState('');
  const recipes = session.store
    .all('recipes')
    .filter((r) => !r.deletedAt)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const wanted = normalize(query);
  const shown = recipes.filter((r) =>
    normalize([r.name, ...r.ingredients.map((i) => i.name)].join(' ')).includes(wanted),
  );
  const suggestion = query ? null : suggestRecipe(recipes, pantry);

  return (
    <Screen
      title="Receitas"
      nav
      wide
      header={
        <>
          <Heading
            title="Receitas"
            subtitle={recipes.length ? plural(recipes.length, 'receita salva', 'receitas salvas') : null}
          />
          <Link to="/receitas/nova" aria-label="Nova receita" className={styles.roundPrimary}>
            <Plus aria-hidden />
          </Link>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2.5">
        {(
          [
            ['/comer', 'O que tem pra comer?', UtensilsCrossed],
            ['/cardapio', 'Cardápio da semana', CalendarDays],
          ] as const
        ).map(([to, text, Icon]) => (
          <Link
            key={to}
            to={to}
            className={`${styles.card} lift flex min-h-14 items-center gap-2.5 px-4! py-2.5! text-sm font-extrabold`}
          >
            <Icon aria-hidden size={20} className="text-accent shrink-0" />
            {text}
          </Link>
        ))}
      </div>
      {!recipes.length ? (
        <EmptyState
          title="Nenhuma receita ainda"
          text="Guarde uma receita e veja na hora o que já tem em casa e o que precisa comprar."
        >
          <Link to="/receitas/nova" className={styles.primary}>
            Adicionar receita
          </Link>
        </EmptyState>
      ) : (
        <>
          <input
            type="search"
            className={styles.input}
            aria-label="Buscar receita ou ingrediente"
            placeholder="Buscar receita ou ingrediente"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {suggestion && (
            <Link
              to={recipePath(suggestion.recipe)}
              data-testid="recipe-suggestion"
              className="lift bg-sage text-sage-ink flex items-center justify-between gap-3 rounded-[34px] py-5 pr-5 pl-6"
            >
              <span className="flex min-w-0 flex-col gap-1 wrap-anywhere">
                <span className="text-sm font-extrabold">Aproveite o que vence</span>
                <span className="font-display line-clamp-3 text-2xl leading-tight">
                  {suggestion.recipe.name}
                </span>
                <span className="text-sm">
                  {suggestion.item.name}: {suggestion.expiry.long.toLowerCase()}
                </span>
              </span>
              <Blob name={recipeArt(suggestion.recipe)} size={52} />
            </Link>
          )}
          <ul className="stagger flex flex-col gap-3 lg:grid lg:grid-cols-2">
            {shown.map((recipe) => {
              const { buying, check, cents } = summary(checkRecipe(recipe, 1, pantry));
              return (
                <li key={recipe.id}>
                  <Link
                    to={recipePath(recipe)}
                    data-testid="recipe-card"
                    className={`${styles.card} lift flex min-h-22 items-center gap-3.5 px-4!`}
                  >
                    <Blob name={recipeArt(recipe)} size={42} />
                    <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
                      <strong className="font-display line-clamp-2 text-lg font-semibold">
                        {recipe.name}
                      </strong>
                      <span className="text-muted text-sm">
                        {cents
                          ? `${formatMoney(cents)} para completar`
                          : plural(recipe.ingredients.length, 'ingrediente', 'ingredientes')}
                      </span>
                    </span>
                    {buying.length ? (
                      <Tag tone="berry">{buying.length === 1 ? 'Falta 1' : `Faltam ${buying.length}`}</Tag>
                    ) : check ? (
                      <Tag tone="honey">Conferir</Tag>
                    ) : (
                      <Tag tone="sage">Tem tudo</Tag>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          {!shown.length && <p className="text-muted text-center">Nada encontrado.</p>}
        </>
      )}
    </Screen>
  );
}
