// "O que tem pra comer?": o que dá para cozinhar com o que há em casa, começando pelo que vai vencer.
import { normalize } from './catalog';
import { expiryInfo, type ExpiryInfo } from './items';
import { checkRecipe, sameName, toBuy, type Line, type Pantry } from './recipes';
import type { Item, Recipe } from './types';

/** Quase toda casa tem e quase ninguém cadastra: só contam como falta se estiverem marcados assim. */
const BASICS = new Set(['sal', 'oleo', 'pimenta do reino'].map(sameName));
const ALMOST_MAX = 3;

export interface Dish {
  recipe: Recipe;
  /** Sugestão do app, ainda não guardada nas receitas da casa. */
  idea: boolean;
  /** Linhas da conferência que contam (sem os temperos básicos não cadastrados). */
  lines: Line[];
  missing: Line[];
  /** O que precisa ser conferido em casa. */
  check: Line[];
  /** O que o prato aproveita e está para vencer, do mais urgente para o menos. */
  expiring: { item: Item; expiry: ExpiryInfo }[];
}

function dish(recipe: Recipe, idea: boolean, pantry: Pantry): Dish {
  const lines = checkRecipe(recipe, 1, pantry).filter((l) => l.item || !BASICS.has(sameName(l.name)));
  const expiring = lines
    .flatMap(({ item }) => {
      const expiry = item && expiryInfo(item, pantry.today);
      return expiry?.alerting && expiry.days >= 0 ? [{ item: item!, expiry }] : [];
    })
    .sort((a, b) => a.expiry.days - b.expiry.days);
  return {
    recipe,
    idea,
    lines,
    missing: toBuy(lines),
    check: lines.filter((l) => l.state === 'check'),
    expiring,
  };
}

const byUsefulness = (a: Dish, b: Dish) =>
  b.expiring.length - a.expiring.length ||
  (a.expiring[0]?.expiry.days ?? 0) - (b.expiring[0]?.expiry.days ?? 0) ||
  a.missing.length - b.missing.length ||
  a.check.length - b.check.length ||
  Number(a.idea) - Number(b.idea) ||
  a.recipe.name.localeCompare(b.recipe.name, 'pt-BR');

/** now: dá para fazer agora; almost: faltam até três coisas. Receita da casa com o mesmo nome esconde a ideia. */
export function whatToEat(recipes: Recipe[], ideas: readonly Recipe[], pantry: Pantry) {
  const saved = recipes.filter((r) => !r.deletedAt);
  const names = new Set(saved.map((r) => normalize(r.name)));
  const dishes = [
    ...saved.map((r) => dish(r, false, pantry)),
    ...ideas.filter((r) => !names.has(normalize(r.name))).map((r) => dish(r, true, pantry)),
  ]
    // Sem nada em casa que sirva, não é uma sugestão.
    .filter((d) => d.lines.some((l) => l.state === 'have' || l.state === 'short' || l.state === 'check'))
    .sort(byUsefulness);
  return {
    now: dishes.filter((d) => !d.missing.length),
    almost: dishes.filter((d) => d.missing.length > 0 && d.missing.length <= ALMOST_MAX),
  };
}
