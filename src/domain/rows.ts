// Converte os registros do app (camelCase) nas linhas do banco (snake_case) e de volta.
import { cleanIngredients } from './recipes';
import { cleanSectorOrder } from './sectors';
import type { CollectionName, Collections } from './types';
import { RECIPE_UNITS } from './units';

export const TABLES: Record<CollectionName, string> = {
  items: 'items',
  events: 'stock_events',
  markets: 'markets',
  products: 'products',
  prices: 'prices',
  recipes: 'recipes',
  plans: 'plans',
  planEntries: 'plan_entries',
  meals: 'meals',
  budgets: 'budgets',
};

const STAMP = { changedAt: 'changed_at', deletedAt: 'deleted_at' } as const;

// O tipo obriga a listar todos os campos: campo novo sem coluna não compila.
const FIELDS: { [C in CollectionName]: Record<keyof Collections[C], string> } = {
  items: {
    id: 'id',
    name: 'name',
    sector: 'sector',
    location: 'location',
    status: 'status',
    quantity: 'quantity',
    unit: 'unit',
    expiresOn: 'expires_on',
    alertDays: 'alert_days',
    brand: 'brand',
    onList: 'on_list',
    checked: 'checked',
    listNote: 'list_note',
    minQuantity: 'min_quantity',
    minUnit: 'min_unit',
    addedBy: 'added_by',
    pickedBy: 'picked_by',
    ...STAMP,
  },
  events: {
    id: 'id',
    itemId: 'item_id',
    itemName: 'item_name',
    kind: 'kind',
    cents: 'cents',
    happenedOn: 'happened_on',
    ...STAMP,
  },
  markets: { id: 'id', name: 'name', kind: 'kind', sectorOrder: 'sector_order', ...STAMP },
  products: {
    id: 'id',
    barcode: 'barcode',
    name: 'name',
    itemName: 'item_name',
    brand: 'brand',
    sector: 'sector',
    size: 'size',
    sizeUnit: 'size_unit',
    ...STAMP,
  },
  prices: {
    id: 'id',
    itemId: 'item_id',
    itemName: 'item_name',
    productId: 'product_id',
    marketId: 'market_id',
    cents: 'cents',
    per: 'unit',
    quantity: 'quantity',
    kind: 'kind',
    happenedOn: 'happened_on',
    expiresOn: 'expires_on',
    purchaseId: 'purchase_id',
    ...STAMP,
  },
  recipes: {
    id: 'id',
    name: 'name',
    servings: 'servings',
    ingredients: 'ingredients',
    steps: 'steps',
    ...STAMP,
  },
  plans: {
    id: 'id',
    name: 'name',
    plannedOn: 'planned_on',
    limitCents: 'limit_cents',
    doneOn: 'done_on',
    purchaseId: 'purchase_id',
    forecastCents: 'forecast_cents',
    ...STAMP,
  },
  planEntries: {
    id: 'id',
    planId: 'plan_id',
    kind: 'kind',
    recipeId: 'recipe_id',
    times: 'times',
    name: 'name',
    quantity: 'quantity',
    unit: 'unit',
    ...STAMP,
  },
  meals: { id: 'id', day: 'day', recipeId: 'recipe_id', ...STAMP },
  budgets: { id: 'id', limitCents: 'limit_cents', ...STAMP },
};

// Colunas "numeric", que podem chegar como texto.
const DECIMALS: Partial<Record<CollectionName, string[]>> = {
  items: ['quantity', 'minQuantity'],
  products: ['size'],
  prices: ['quantity'],
  planEntries: ['times', 'quantity'],
};

export type Row = Record<string, unknown>;

export function toRow<C extends CollectionName>(
  collection: C,
  record: Collections[C],
  householdId: string,
): Row {
  const source = record as unknown as Record<string, unknown>;
  const row: Row = { household_id: householdId };
  for (const [key, column] of Object.entries<string>(FIELDS[collection])) row[column] = source[key] ?? null;
  return row;
}

export function fromRow<C extends CollectionName>(collection: C, row: Row): Collections[C] {
  const record: Record<string, unknown> = {};
  for (const [key, column] of Object.entries<string>(FIELDS[collection])) record[key] = row[column] ?? null;
  // O banco devolve o horário em outro formato; padroniza para comparar.
  record.changedAt = new Date(record.changedAt as string).toISOString();
  if (record.deletedAt) record.deletedAt = new Date(record.deletedAt as string).toISOString();
  for (const key of DECIMALS[collection] ?? []) if (record[key] !== null) record[key] = Number(record[key]);
  if (collection === 'recipes') record.ingredients = cleanIngredients(record.ingredients);
  if (collection === 'markets') record.sectorOrder = cleanSectorOrder(record.sectorOrder);
  if (collection === 'planEntries' && record.unit !== null)
    record.unit = RECIPE_UNITS.find((u) => u === record.unit) ?? 'un';
  return record as unknown as Collections[C];
}
