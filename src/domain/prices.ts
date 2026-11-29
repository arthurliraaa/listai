// Histórico, comparação e previsão. Só leitura: nada aqui altera registros.
import { normalize } from './catalog';
import { isOnList } from './items';
import { percentChange } from './money';
import type { Item, Price, PriceUnit, Product } from './types';

/** O tipo de item de que se quer saber o preço. id é nulo quando não há item na despensa. */
export interface Target {
  id: string | null;
  name: string;
}

export const lineTotal = (price: Pick<Price, 'cents' | 'quantity'>) =>
  Math.round(price.cents * price.quantity);

export const sumTotal = (prices: Price[]) => prices.reduce((total, p) => total + lineTotal(p), 0);

export const livePrices = (prices: Price[]) => prices.filter((p) => !p.deletedAt);

/** Do mais novo para o mais antigo. */
export const latestFirst = (a: Price, b: Price) =>
  b.happenedOn.localeCompare(a.happenedOn) || b.changedAt.localeCompare(a.changedAt);

/**
 * Os preços de um tipo. Vale o vínculo com o item; preço sem item (ou de um item excluído)
 * é reconhecido pelo nome.
 */
export function pricesFor(prices: Price[], target: Target, items: Item[]): Price[] {
  const existing = new Set(items.filter((i) => !i.deletedAt).map((i) => i.id));
  const name = normalize(target.name);
  return livePrices(prices).filter((p) =>
    p.itemId && existing.has(p.itemId) ? p.itemId === target.id : normalize(p.itemName) === name,
  );
}

export type Base = 'kg' | 'L' | 'un';
export interface UnitPrice {
  cents: number;
  base: Base;
}

/** Preço por quilo ou litro quando dá para saber; senão, por unidade. */
export function unitPrice(price: Pick<Price, 'cents' | 'per'>, product: Product | null): UnitPrice {
  if (price.per === 'kg') return { cents: price.cents, base: 'kg' };
  if (!product?.size || !product.sizeUnit) return { cents: price.cents, base: 'un' };
  const small = product.sizeUnit === 'g' || product.sizeUnit === 'ml';
  const amount = small ? product.size / 1000 : product.size;
  const base = product.sizeUnit === 'g' || product.sizeUnit === 'kg' ? 'kg' : 'L';
  return { cents: Math.round(price.cents / amount), base };
}

/** Variação em porcentagem; null quando as medidas não são comparáveis. */
export const compare = (now: UnitPrice, before: UnitPrice) =>
  now.base === before.base ? percentChange(now.cents, before.cents) : null;

type Products = Map<string, Product>;
export const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((r) => [r.id, r]));
export const productOf = (price: Pick<Price, 'productId'>, products: Products) =>
  (price.productId && products.get(price.productId)) || null;

export interface Preference {
  marketId?: string | null;
  productId?: string | null;
  /** Marca preferida do item. */
  brand?: string | null;
  products?: Products;
}

/**
 * O preço antigo que serve de referência. Ordem de preferência: o mesmo produto, o mesmo mercado,
 * a marca preferida e, por fim, o mais recente. O que está no carrinho agora não conta.
 */
export function reference(
  candidates: Price[],
  { marketId, productId, brand, products }: Preference = {},
): Price | null {
  const wanted = normalize(brand);
  const score = (p: Price) =>
    (productId && p.productId === productId ? 4 : 0) +
    (marketId && p.marketId === marketId ? 2 : 0) +
    (wanted && products && normalize(productOf(p, products)?.brand) === wanted ? 1 : 0);
  return (
    candidates
      .filter((p) => !p.deletedAt && p.kind !== 'cart')
      .sort((a, b) => score(b) - score(a) || latestFirst(a, b))[0] ?? null
  );
}

/** Quanto costuma ser levado: a soma do mesmo tipo na última feira em que apareceu. */
export function usualQuantity(candidates: Price[], per: PriceUnit): number {
  const bought = candidates.filter((p) => p.kind === 'bought' && p.per === per).sort(latestFirst);
  const last = bought[0];
  if (!last) return 1;
  const same = bought.filter((p) => p.purchaseId === last.purchaseId);
  return Math.round(same.reduce((total, p) => total + p.quantity, 0) * 1000) / 1000;
}

export interface Estimate {
  cents: number;
  quantity: number;
  price: Price;
}

export function estimate(candidates: Price[], preference: Preference = {}): Estimate | null {
  const price = reference(candidates, preference);
  if (!price) return null;
  const quantity = usualQuantity(candidates, price.per);
  return { cents: lineTotal({ cents: price.cents, quantity }), quantity, price };
}

/** Compras já finalizadas, da mais recente para a mais antiga. */
export function purchases(prices: Price[]) {
  const groups = new Map<string, Price[]>();
  for (const p of livePrices(prices)) {
    if (p.kind !== 'bought' || !p.purchaseId) continue;
    groups.set(p.purchaseId, [...(groups.get(p.purchaseId) ?? []), p]);
  }
  return [...groups]
    .map(([id, lines]) => {
      const newest = [...lines].sort(latestFirst)[0]!;
      return {
        id,
        happenedOn: newest.happenedOn,
        changedAt: newest.changedAt,
        total: sumTotal(lines),
        count: lines.length,
        marketIds: [...new Set(lines.map((l) => l.marketId))],
      };
    })
    .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn) || b.changedAt.localeCompare(a.changedAt));
}

export const cartOf = (prices: Price[]) =>
  livePrices(prices)
    .filter((p) => p.kind === 'cart')
    .sort(latestFirst);

/**
 * Previsão da feira: o que já está no carrinho com preço, mais a estimativa do que está na lista
 * e ainda não tem preço de hoje.
 */
export function forecast(items: Item[], prices: Price[], products: Product[], marketId: string | null) {
  const cart = cartOf(prices);
  const map = byId(products);
  const estimates = new Map<string, Estimate>();
  const unknown: Item[] = [];
  const missing: Item[] = [];
  for (const item of items.filter(isOnList)) {
    const own = pricesFor(prices, item, items);
    if (own.some((p) => p.kind === 'cart')) continue;
    missing.push(item);
    const found = estimate(own, { marketId, brand: item.brand, products: map });
    if (found) estimates.set(item.id, found);
    else unknown.push(item);
  }
  const inCart = sumTotal(cart);
  const remaining = [...estimates.values()].reduce((total, e) => total + e.cents, 0);
  return {
    inCart,
    inCartCount: cart.length,
    remaining,
    /** Itens da lista que ainda não têm preço no carrinho. */
    missing,
    estimates,
    /** Itens sem nenhum preço anterior: ficam de fora da soma. */
    unknown,
    total: inCart + remaining,
  };
}

/** Preços do mesmo produto no mesmo mercado formam uma linha do histórico. */
export function series(candidates: Price[]) {
  const groups = new Map<string, Price[]>();
  for (const p of [...candidates].sort(latestFirst)) {
    const key = `${p.productId ?? ''}|${p.marketId}|${p.per}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  // A primeira série é a do registro mais recente; dentro de cada uma, do mais antigo para o mais novo.
  return [...groups].map(([key, list]) => ({ key, prices: list.reverse() }));
}

/** O preço mais recente de cada produto em cada mercado, do menor para o maior preço por medida. */
export function ranking(candidates: Price[], products: Product[]) {
  const map = byId(products);
  const rows = series(candidates).map(({ prices }) => {
    const price = prices.at(-1)!;
    return { price, unit: unitPrice(price, productOf(price, map)) };
  });
  // Só dá para ordenar o que tem a mesma medida: quilo e litro primeiro, "por unidade" depois.
  const order: Base[] = ['kg', 'L', 'un'];
  return rows.sort(
    (a, b) => order.indexOf(a.unit.base) - order.indexOf(b.unit.base) || a.unit.cents - b.unit.cents,
  );
}

/** O tipo atual de um produto: se o item foi renomeado depois da compra, vale o nome novo. */
export function typeOfProduct(product: Product, prices: Price[], items: Item[]): string {
  const existing = byId(items.filter((i) => !i.deletedAt));
  const linked = livePrices(prices)
    .filter((p) => p.productId === product.id)
    .sort(latestFirst)
    .flatMap((p) => (p.itemId && existing.get(p.itemId)) || []);
  return linked[0]?.name ?? product.itemName;
}

/** Todos os tipos que já têm preço, do registrado mais recentemente para o mais antigo. */
export function pricedTypes(prices: Price[], items: Item[]) {
  const byItem = byId(items.filter((i) => !i.deletedAt));
  const types = new Map<string, { target: Target; latest: Price; count: number }>();
  for (const p of livePrices(prices).sort(latestFirst)) {
    const item = (p.itemId && byItem.get(p.itemId)) || null;
    const name = item?.name ?? p.itemName;
    const key = normalize(name);
    const found = types.get(key);
    if (found) found.count++;
    else types.set(key, { target: { id: item?.id ?? null, name }, latest: p, count: 1 });
  }
  return [...types.values()];
}
