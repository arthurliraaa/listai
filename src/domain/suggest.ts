// Sugestões ao digitar na lista e itens para começar a despensa de uma vez.
import { normalize } from './catalog';
import { alive, isOnList } from './items';
import type { Item } from './types';

/** O que quase toda casa compra. Serve para começar a despensa e completar as sugestões. */
export const STARTER: readonly string[] = [
  'Arroz',
  'Feijão',
  'Macarrão',
  'Açúcar',
  'Sal',
  'Café',
  'Leite',
  'Óleo',
  'Farinha',
  'Ovos',
  'Pão',
  'Manteiga',
  'Queijo',
  'Frango',
  'Carne',
  'Tomate',
  'Cebola',
  'Alho',
  'Banana',
  'Molho de tomate',
  'Detergente',
  'Sabão em pó',
  'Papel higiênico',
  'Sabonete',
];

/** Primeiro o que a casa já teve (despensa e compras), depois os itens comuns. */
export function suggest(
  items: Item[],
  bought: { itemName: string; deletedAt: string | null }[],
  draft: string,
  limit = 5,
): string[] {
  const typed = normalize(draft);
  if (!typed) return [];
  const seen = new Set(items.filter(isOnList).map((i) => normalize(i.name)));
  const names = [
    ...alive(items).map((i) => i.name),
    ...bought.filter((p) => !p.deletedAt).map((p) => p.itemName),
    ...STARTER,
  ];
  const found: { name: string; first: boolean }[] = [];
  for (const name of names) {
    const key = normalize(name);
    if (seen.has(key) || !` ${key}`.includes(` ${typed}`)) continue;
    seen.add(key);
    found.push({ name, first: key.startsWith(typed) });
  }
  // A ordem de origem se mantém; só quem começa pelo texto digitado passa à frente.
  return found
    .sort((a, b) => Number(b.first) - Number(a.first))
    .slice(0, limit)
    .map((f) => f.name);
}
