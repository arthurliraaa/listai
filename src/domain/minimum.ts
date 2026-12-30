// "Sempre ter 2 leites": abaixo da quantidade mínima, o item passa a "Acabando" e entra na lista.
import type { Unit } from './sectors';
import type { Item } from './types';

const SCALE: Partial<Record<Unit, { base: string; factor: number }>> = {
  g: { base: 'peso', factor: 0.001 },
  kg: { base: 'peso', factor: 1 },
  ml: { base: 'volume', factor: 0.001 },
  L: { base: 'volume', factor: 1 },
};
// Unidade, caixa, lata, pacote: tudo o que se conta vale igual, porque a compra volta em "un".
const scaleOf = (unit: Unit | null) => (unit && SCALE[unit]) || { base: 'contagem', factor: 1 };

export function belowMinimum(item: Pick<Item, 'quantity' | 'unit' | 'minQuantity' | 'minUnit'>): boolean {
  if (item.quantity === null || item.minQuantity === null) return false;
  const have = scaleOf(item.unit);
  const want = scaleOf(item.minUnit);
  return have.base === want.base && item.quantity * have.factor < item.minQuantity * want.factor - 1e-9;
}

export const applyMinimum = (item: Item): Item =>
  item.status === 'tem' && belowMinimum(item) ? { ...item, status: 'acabando' } : item;
