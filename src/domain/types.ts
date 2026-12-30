import type { LocationId, SectorId, Status, Unit } from './sectors';
import type { RecipeUnit } from './units';

/** Todo registro sincronizado: vale a versão com changedAt mais recente; excluir é preencher deletedAt. */
export interface Stamped {
  id: string;
  changedAt: string;
  deletedAt: string | null;
}

export interface Item extends Stamped {
  name: string;
  sector: SectorId;
  location: LocationId;
  status: Status;
  quantity: number | null;
  unit: Unit | null;
  expiresOn: string | null;
  /** Avisar quantos dias antes de vencer. null = sem alerta. */
  alertDays: number | null;
  brand: string | null;
  onList: boolean;
  checked: boolean;
  /** Por que entrou na lista e quanto comprar (por exemplo "Pão caseiro: 1 × 1 kg"). */
  listNote: string | null;
  /** "Sempre ter": abaixo disso o item entra sozinho na lista. */
  minQuantity: number | null;
  minUnit: Unit | null;
  /** Nome de quem pôs na lista e de quem pegou. Vazios fora da lista. */
  addedBy: string | null;
  pickedBy: string | null;
}

export interface Ingredient {
  name: string;
  /** null = a gosto. */
  quantity: number | null;
  unit: RecipeUnit | null;
}

export interface Recipe extends Stamped {
  name: string;
  /** "Rende 2 pães" */
  servings: string | null;
  ingredients: Ingredient[];
  steps: string | null;
}

export interface StockEvent extends Stamped {
  itemId: string;
  itemName: string;
  kind: 'used' | 'wasted';
  /** Valor estimado do que estragou, em centavos. null = sem preço conhecido. */
  cents: number | null;
  happenedOn: string;
}

export const MARKET_KINDS = ['loja', 'online'] as const;
export type MarketKind = (typeof MARKET_KINDS)[number];

export interface Market extends Stamped {
  name: string;
  kind: MarketKind;
  /** Setores na ordem deste mercado. null = ordem comum. */
  sectorOrder: SectorId[] | null;
}

export const SIZE_UNITS = ['g', 'kg', 'ml', 'L'] as const;
export type SizeUnit = (typeof SIZE_UNITS)[number];

/** Um produto específico (marca e embalagem) de um tipo de item. */
export interface Product extends Stamped {
  barcode: string | null;
  name: string;
  /** Tipo a que pertence, como aparece na lista ("Molho de tomate"). */
  itemName: string;
  brand: string | null;
  sector: SectorId;
  /** Conteúdo da embalagem, para comparar pelo preço do quilo ou do litro. */
  size: number | null;
  sizeUnit: SizeUnit | null;
}

export const PRICE_UNITS = ['un', 'kg'] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

/** seen: só anotado; cart: no carrinho; bought: comprado. */
export const PRICE_KINDS = ['seen', 'cart', 'bought'] as const;
export type PriceKind = (typeof PRICE_KINDS)[number];

export interface Price extends Stamped {
  /** Item da despensa, quando existe. O nome fica guardado para o histórico sobreviver à exclusão. */
  itemId: string | null;
  itemName: string;
  productId: string | null;
  marketId: string;
  /** Preço de uma unidade ou de um quilo, em centavos. */
  cents: number;
  per: PriceUnit;
  /** Quantas unidades ou quantos quilos. */
  quantity: number;
  kind: PriceKind;
  happenedOn: string;
  /** Validade informada na hora da compra; vai para o item ao finalizar. */
  expiresOn: string | null;
  /** Une os preços de uma mesma feira. */
  purchaseId: string | null;
}

/** Feira planejada. O que falta comprar não é guardado: é calculado na hora. */
export interface Plan extends Stamped {
  name: string;
  /** Data prevista da compra (AAAA-MM-DD). Também define quem fica com o estoque primeiro. */
  plannedOn: string | null;
  /** Limite de gasto. Passar dele só avisa. */
  limitCents: number | null;
  /** null = aberta. */
  doneOn: string | null;
  /** Guardados ao concluir, para comparar previsão e compra. */
  purchaseId: string | null;
  forecastCents: number | null;
}

/** Uma receita ou um item avulso de uma feira. Cada um é um registro, para duas pessoas não se atrapalharem. */
export interface PlanEntry extends Stamped {
  planId: string;
  kind: 'recipe' | 'item';
  recipeId: string | null;
  /** Quantas vezes a receita entra: 0,5, 1, 2 ou 3. */
  times: number | null;
  /** Avulso, como num ingrediente. Sem quantidade = comprar uma unidade. */
  name: string | null;
  quantity: number | null;
  unit: RecipeUnit | null;
}

/** Uma receita num dia do cardápio. */
export interface Meal extends Stamped {
  day: string;
  recipeId: string;
}

/** Limite de gasto do mês. A casa usa um só registro. */
export interface Budget extends Stamped {
  limitCents: number | null;
}

export interface Collections {
  items: Item;
  events: StockEvent;
  markets: Market;
  products: Product;
  prices: Price;
  recipes: Recipe;
  plans: Plan;
  planEntries: PlanEntry;
  meals: Meal;
  budgets: Budget;
}
export type CollectionName = keyof Collections;
export const COLLECTIONS: readonly CollectionName[] = [
  'items',
  'events',
  'markets',
  'products',
  'prices',
  'recipes',
  'plans',
  'planEntries',
  'meals',
  'budgets',
];
