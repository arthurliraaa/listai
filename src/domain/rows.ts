// Converte os registros do app (camelCase) nas linhas do banco (snake_case) e de volta.
import type { CollectionName, Collections } from './types';

export const TABLES: Record<CollectionName, string> = { items: 'items', events: 'stock_events' };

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
    changedAt: 'changed_at',
    deletedAt: 'deleted_at',
  },
  events: {
    id: 'id',
    itemId: 'item_id',
    itemName: 'item_name',
    kind: 'kind',
    happenedOn: 'happened_on',
    changedAt: 'changed_at',
    deletedAt: 'deleted_at',
  },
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
  if (collection === 'items' && record.quantity !== null) record.quantity = Number(record.quantity);
  return record as unknown as Collections[C];
}
