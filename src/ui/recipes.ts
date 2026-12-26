// A despensa como as receitas a enxergam, e o desenho de cada receita.
import { artFor, guess, type ArtName } from '../domain/catalog';
import { isoDate } from '../domain/dates';
import type { Pantry } from '../domain/recipes';
import type { Recipe } from '../domain/types';
import { useMarkets } from './market';
import { useSession } from './session';

export const SCALES = [
  { id: '0.5', name: 'Meia' },
  { id: '1', name: '1 receita' },
  { id: '2', name: 'Dobro' },
  { id: '3', name: 'Triplo' },
];

export function usePantry(): Pantry {
  const session = useSession();
  const { current } = useMarkets();
  return {
    items: session.store.all('items'),
    prices: session.store.all('prices'),
    products: session.store.all('products'),
    today: isoDate(),
    marketId: current?.id,
  };
}

/** Pelo nome da receita; se não disser nada, pelo primeiro ingrediente conhecido. */
export function recipeArt(recipe: Recipe): ArtName {
  const hint = [recipe.name, ...recipe.ingredients.map((i) => i.name)].map(guess).find(Boolean);
  return hint?.art ?? artFor({ name: recipe.name, sector: 'mercearia' });
}

export const recipePath = (recipe: Recipe) => `/receitas/${encodeURIComponent(recipe.id)}`;
