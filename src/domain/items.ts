// Regras dos alimentos e produtos da casa. Funções puras: recebem o item e devolvem uma cópia alterada.
import { z } from 'zod';
import { normalize } from './catalog';
import { daysBetween, isValidDate, shortDate } from './dates';
import { applyMinimum } from './minimum';
import {
  LOCATION_IDS,
  SECTOR_IDS,
  STATUS_IDS,
  UNITS,
  sectorOrder,
  type SectorId,
  type Status,
  type Unit,
} from './sectors';
import type { Item, Stamped } from './types';

export const NAME_MAX = 60;
export const BRAND_MAX = 40;
const QUANTITY_MAX = 999_999;

export const DEFAULT_ALERT_DAYS = 7;
export const ALERT_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'Não avisar' },
  { value: 0, label: 'No dia do vencimento' },
  { value: 1, label: '1 dia antes' },
  { value: 3, label: '3 dias antes' },
  { value: 7, label: '7 dias antes' },
  { value: 15, label: '15 dias antes' },
  { value: 30, label: '30 dias antes' },
];
export const alertLabel = (days: number | null) =>
  ALERT_OPTIONS.find((o) => o.value === days)?.label ?? `${days} dias antes`;

const COUNTABLE: readonly Unit[] = ['un', 'pacote', 'caixa', 'lata', 'pote', 'garrafa', 'sachê', 'rolo'];
const PLURALS: Partial<Record<Unit, string>> = {
  pacote: 'pacotes',
  caixa: 'caixas',
  lata: 'latas',
  pote: 'potes',
  garrafa: 'garrafas',
  sachê: 'sachês',
  rolo: 'rolos',
};

/** Aceita "1,5" ou "1.5". Vazio vira null (quantidade não informada). */
export function parseQuantity(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const text = String(value).trim().replace(',', '.');
  const n = /^\d+(\.\d{1,3})?$/.test(text) ? Number(text) : NaN;
  if (!Number.isFinite(n) || n > QUANTITY_MAX)
    throw new Error('Quantidade inválida. Use um número, por exemplo 2 ou 1,5.');
  return n;
}

export function formatQuantity(quantity: number | null, unit: Unit | null): string {
  if (quantity === null) return '';
  const label = !unit ? 'un' : (quantity > 1 && PLURALS[unit]) || unit;
  return `${quantity.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${label}`;
}

/** Marca o momento da mudança, sempre depois da anterior (é o que decide qual versão vale na sincronização). */
export function stamp(previous: string | null, now = Date.now()): string {
  const before = previous ? Date.parse(previous) : 0;
  return new Date(Math.max(now, before + 1)).toISOString();
}

const schema = z.object({
  name: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, ' '))
    .pipe(
      z.string().min(1, 'Dê um nome ao item.').max(NAME_MAX, `Use no máximo ${NAME_MAX} letras no nome.`),
    ),
  sector: z.enum(SECTOR_IDS, 'Escolha o setor.'),
  location: z.enum(LOCATION_IDS, 'Escolha onde fica.'),
  status: z.enum(STATUS_IDS, 'Escolha a situação.'),
  expiresOn: z.string().refine(isValidDate, 'Data de validade inválida.').nullable(),
  alertDays: z
    .number()
    .int('Alerta de validade inválido.')
    .min(0, 'Alerta de validade inválido.')
    .max(365, 'Alerta de validade inválido.')
    .nullable(),
  brand: z
    .string()
    .trim()
    .max(BRAND_MAX, `Use no máximo ${BRAND_MAX} letras na marca.`)
    .nullable()
    .transform((s) => s || null),
  onList: z.boolean(),
  checked: z.boolean(),
  listNote: z
    .string()
    .trim()
    .max(120, 'Anotação da lista longa demais.')
    .nullable()
    .transform((s) => s || null),
});

/** Campos como chegam do formulário: quantidade pode ser texto e a unidade, qualquer texto. */
export type ItemInput = Partial<Omit<Item, 'quantity' | 'unit' | 'minQuantity' | 'minUnit'>> & {
  quantity?: number | string | null;
  unit?: string | null;
  minQuantity?: number | string | null;
  minUnit?: string | null;
};

type Draft = ItemInput & Pick<Item, 'id' | 'changedAt' | 'deletedAt'>;

function validate(draft: Draft): Item {
  const result = schema.safeParse({ ...draft, expiresOn: draft.expiresOn || null });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? 'Dados inválidos.');
  const data = result.data;
  const quantity = parseQuantity(draft.quantity);
  const unit = quantity === null ? null : (UNITS.find((u) => u === draft.unit) ?? 'un');
  const minQuantity = parseQuantity(draft.minQuantity) || null;
  const minUnit = minQuantity === null ? null : (UNITS.find((u) => u === draft.minUnit) ?? 'un');
  return {
    id: draft.id,
    changedAt: draft.changedAt,
    deletedAt: draft.deletedAt,
    ...data,
    quantity,
    unit,
    minQuantity,
    minUnit,
    addedBy: draft.addedBy ?? null,
    pickedBy: draft.pickedBy ?? null,
    checked: data.checked && (data.status !== 'tem' || data.onList),
    // Fora da lista, a anotação da lista não faz sentido.
    listNote: data.status !== 'tem' || data.onList ? data.listNote : null,
  };
}

export function createItem(input: ItemInput, { id, now = Date.now() }: { id: string; now?: number }): Item {
  return validate({
    sector: 'mercearia',
    location: 'armario',
    status: 'tem',
    expiresOn: null,
    alertDays: DEFAULT_ALERT_DAYS,
    brand: null,
    ...input,
    id,
    onList: false,
    checked: false,
    listNote: null,
    deletedAt: null,
    changedAt: stamp(null, now),
  });
}

export function updateItem(item: Item, patch: ItemInput, now = Date.now()): Item {
  return validate({ ...item, ...patch, id: item.id, changedAt: stamp(item.changedAt, now) });
}

export function setStatus(item: Item, status: Status, now?: number): Item {
  return updateItem(
    item,
    {
      status,
      ...(status === 'tem' && { onList: false, checked: false }),
      // O que acabou não tem mais quantidade nem validade: a próxima compra começa do zero.
      ...(status === 'falta' && { quantity: null, expiresOn: null }),
    },
    now,
  );
}

export const isOnList = (item: Item) => !item.deletedAt && (item.status !== 'tem' || item.onList);
export const alive = (items: Item[]) => items.filter((i) => !i.deletedAt);
export const toggleOnList = (item: Item, onList: boolean, now?: number) =>
  updateItem(item, { onList, checked: false }, now);
export const setChecked = (item: Item, checked: boolean, now?: number) => updateItem(item, { checked }, now);
export const remove = <T extends Stamped>(record: T, now = Date.now()): T => ({
  ...record,
  deletedAt: new Date(now).toISOString(),
  changedAt: stamp(record.changedAt, now),
});
/** Desfazer: volta ao conteúdo antigo com um carimbo mais novo que o atual. */
export const restore = <T extends Stamped>(previous: T, current: T, now = Date.now()): T => ({
  ...previous,
  changedAt: stamp(current.changedAt, now),
});

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, 'pt-BR');

/** `order`: a ordem dos setores no mercado escolhido. */
export function groupBySector(items: Item[], order?: readonly SectorId[] | null) {
  return sectorOrder(order)
    .map((sector) => ({
      sector,
      items: items.filter((i) => i.sector === sector).sort(byName),
    }))
    .filter((g) => g.items.length);
}

export interface ExpiryInfo {
  days: number;
  /** vencido: sempre; urgente e perto: só quando o alerta do item já começou. */
  level: 'vencido' | 'urgente' | 'perto' | 'ok';
  /** O item está dentro do período de alerta que a pessoa escolheu. */
  alerting: boolean;
  short: string;
  long: string;
  date: string;
}

/** null quando não há validade para acompanhar. */
export function expiryInfo(item: Item, today: string): ExpiryInfo | null {
  if (!item.expiresOn || item.status === 'falta') return null;
  const days = daysBetween(today, item.expiresOn);
  const alerting = item.alertDays !== null && days <= item.alertDays;
  const level = days < 0 ? 'vencido' : !alerting ? 'ok' : days <= 2 ? 'urgente' : 'perto';
  const short =
    days < 0
      ? 'Vencido'
      : days === 0
        ? 'Hoje'
        : days === 1
          ? 'Amanhã'
          : days <= 30
            ? `${days} dias`
            : shortDate(item.expiresOn);
  const long =
    days < -1
      ? `Venceu há ${-days} dias`
      : days === -1
        ? 'Venceu ontem'
        : days === 0
          ? 'Vence hoje'
          : days === 1
            ? 'Vence amanhã'
            : `Vence em ${days} dias`;
  return { days, level, alerting, short, long, date: shortDate(item.expiresOn) };
}

/** Itens com alerta de validade ativo agora, do mais urgente para o menos. */
export function expiryAlerts(items: Item[], today: string): Item[] {
  return alive(items)
    .filter((i) => expiryInfo(i, today)?.alerting)
    .sort((a, b) => (a.expiresOn ?? '').localeCompare(b.expiresOn ?? '') || byName(a, b));
}

export function counts(items: Item[]) {
  const list = alive(items);
  return {
    total: list.length,
    acabando: list.filter((i) => i.status === 'acabando').length,
    falta: list.filter((i) => i.status === 'falta').length,
    onList: list.filter(isOnList).length,
  };
}

export interface Filter {
  query?: string;
  location?: string;
  /** um dos três estados, ou "repor" (acabando + falta) */
  status?: string;
}

export function filterItems(items: Item[], { query = '', location = '', status = '' }: Filter = {}) {
  const q = normalize(query);
  return alive(items)
    .filter(
      (i) =>
        (!q || normalize(`${i.name} ${i.brand ?? ''}`).includes(q)) &&
        (!location || i.location === location) &&
        (!status || (status === 'repor' ? i.status !== 'tem' : i.status === status)),
    )
    .sort(byName);
}

export function findByName(items: Item[], name: string): Item | null {
  const wanted = normalize(name);
  return alive(items).find((i) => normalize(i.name) === wanted) ?? null;
}

/** Itens marcados na lista voltam para a casa. Devolve só os que mudaram. */
export function finishPurchase(items: Item[], now?: number): Item[] {
  return alive(items)
    .filter((i) => i.checked && isOnList(i))
    .map((i) =>
      updateItem(i, { status: 'tem', onList: false, checked: false, quantity: null, expiresOn: null }, now),
    );
}

const countsDown = (item: Item): item is Item & { quantity: number; unit: Unit } =>
  item.quantity !== null && item.quantity > 1 && item.unit !== null && COUNTABLE.includes(item.unit);

export const consumeLabel = (item: Item) => (countsDown(item) ? `Usei 1 ${item.unit}` : 'Acabou');

export const consumeOne = (item: Item, now?: number): Item =>
  countsDown(item)
    ? applyMinimum(updateItem(item, { quantity: Math.round((item.quantity - 1) * 1000) / 1000 }, now))
    : setStatus(item, 'falta', now);
