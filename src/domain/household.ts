// Leva para a casa compartilhada o que foi cadastrado só no aparelho, sem repetir o que a casa já tem.
import { normalize } from './catalog';
import { findByName } from './items';
import { findMarket, findProduct } from './market';
import type {
  Budget,
  Item,
  Market,
  Meal,
  Plan,
  PlanEntry,
  Price,
  Product,
  Recipe,
  StockEvent,
} from './types';

export interface HouseData {
  items: Item[];
  events: StockEvent[];
  markets: Market[];
  products: Product[];
  prices: Price[];
  recipes: Recipe[];
  plans: Plan[];
  planEntries: PlanEntry[];
  meals: Meal[];
  budgets: Budget[];
}

export function mergeIntoHouse(local: HouseData, house: HouseData, newId: () => string): HouseData {
  const out: HouseData = {
    items: [],
    events: [],
    markets: [],
    products: [],
    prices: [],
    recipes: [],
    plans: [],
    planEntries: [],
    meals: [],
    budgets: [],
  };

  // Receita com o mesmo nome de uma da casa não é repetida. O mapa mantém as feiras ligadas a elas.
  const named = new Map(house.recipes.filter((r) => !r.deletedAt).map((r) => [normalize(r.name), r.id]));
  const recipeIds = new Map<string, string>();
  for (const recipe of local.recipes) {
    if (recipe.deletedAt) continue;
    const twin = named.get(normalize(recipe.name));
    const id = twin ?? newId();
    recipeIds.set(recipe.id, id);
    if (!twin) out.recipes.push({ ...recipe, id });
  }

  // Feiras não são juntadas pelo nome: "Feira da semana" de duas pessoas são duas intenções.
  const planIds = new Map<string, string>();
  for (const plan of local.plans) {
    if (plan.deletedAt) continue;
    const id = newId();
    planIds.set(plan.id, id);
    out.plans.push({ ...plan, id });
  }
  for (const entry of local.planEntries) {
    const planId = planIds.get(entry.planId);
    if (entry.deletedAt || !planId) continue;
    // Receita já excluída no aparelho continua apontando para ela: a feira mostra "receita excluída".
    const recipeId = entry.recipeId && (recipeIds.get(entry.recipeId) ?? entry.recipeId);
    out.planEntries.push({ ...entry, id: newId(), planId, recipeId });
  }

  for (const meal of local.meals) {
    const recipeId = recipeIds.get(meal.recipeId);
    if (!meal.deletedAt && recipeId) out.meals.push({ ...meal, id: newId(), recipeId });
  }
  // O limite da casa vale mais que o do aparelho.
  const budget = local.budgets.find((b) => !b.deletedAt && b.limitCents !== null);
  if (budget && !house.budgets.some((b) => !b.deletedAt)) out.budgets.push({ ...budget, id: newId() });

  // Cada mapa leva o id do aparelho ao id correspondente na casa.
  const itemIds = new Map<string, string>();
  const newItems = new Set<string>();
  for (const item of local.items) {
    if (item.deletedAt) continue;
    const twin = findByName(house.items, item.name);
    const id = twin?.id ?? newId();
    itemIds.set(item.id, id);
    if (twin) continue;
    newItems.add(item.id);
    out.items.push({ ...item, id });
  }

  // Histórico de uso só dos itens que foram de fato copiados.
  for (const event of local.events) {
    if (newItems.has(event.itemId))
      out.events.push({ ...event, id: newId(), itemId: itemIds.get(event.itemId)! });
  }

  const marketIds = new Map<string, string>();
  for (const market of local.markets) {
    const twin = market.deletedAt ? null : findMarket(house.markets, market.name);
    const id = twin?.id ?? newId();
    marketIds.set(market.id, id);
    // Mercado excluído vai junto (excluído), para o histórico continuar mostrando o nome.
    if (!twin) out.markets.push({ ...market, id });
  }

  const productIds = new Map<string, string>();
  for (const product of local.products) {
    const twin = product.deletedAt ? null : findProduct(house.products, product);
    const id = twin?.id ?? newId();
    productIds.set(product.id, id);
    if (!twin) out.products.push({ ...product, id });
  }

  for (const price of local.prices) {
    if (price.deletedAt) continue;
    out.prices.push({
      ...price,
      id: newId(),
      itemId: (price.itemId && itemIds.get(price.itemId)) || null,
      productId: (price.productId && productIds.get(price.productId)) || null,
      marketId: marketIds.get(price.marketId) ?? price.marketId,
    });
  }
  return out;
}
