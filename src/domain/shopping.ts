// A feira: anotar preço, colocar e tirar do carrinho e finalizar. Devolve só os registros que mudaram.
import { guess } from './catalog';
import { alive, createItem, findByName, finishPurchase, isOnList, parseQuantity, updateItem } from './items';
import { applyMinimum } from './minimum';
import { createPrice, createProduct, findProduct, updatePrice, type ProductInput } from './market';
import { cartOf, livePrices } from './prices';
import type { SectorId } from './sectors';
import type { Item, Price, PriceUnit, Product } from './types';

export interface Changes {
  items?: Item[];
  products?: Product[];
  prices?: Price[];
}

export interface Entry {
  /** Item escolhido na despensa; sem ele, o nome do tipo decide. */
  itemId?: string | null;
  itemName: string;
  /** Produto já conhecido. */
  productId?: string | null;
  /** Dados para reconhecer ou criar um produto (código, marca, tamanho). */
  product?: Omit<ProductInput, 'itemName'>;
  marketId: string;
  cents: number;
  per: PriceUnit;
  quantity: number | string;
  expiresOn?: string | null;
  happenedOn: string;
}

interface Data {
  items: Item[];
  products: Product[];
}
interface Context {
  newId: () => string;
  now?: number;
}

function itemFor(entry: Entry, items: Item[]) {
  const chosen = entry.itemId ? alive(items).find((i) => i.id === entry.itemId) : null;
  return chosen ?? findByName(items, entry.itemName);
}

function productFor(entry: Entry, itemName: string, products: Product[], { newId, now }: Context) {
  const known = entry.productId ? products.find((p) => p.id === entry.productId && !p.deletedAt) : null;
  if (known) return { product: known, created: false };
  const extra = entry.product;
  if (!extra?.barcode && !extra?.brand?.trim() && !String(extra?.size ?? '').trim())
    return { product: null, created: false };
  const input: ProductInput = { ...extra, itemName, sector: extra?.sector ?? guess(itemName)?.sector };
  const found = findProduct(products, input);
  if (found) return { product: found, created: false };
  return { product: createProduct(input, { id: newId(), now }), created: true };
}

function priceFrom(
  entry: Entry,
  kind: 'seen' | 'cart',
  item: Item | null,
  product: Product | null,
  { newId, now }: Context,
) {
  const quantity = parseQuantity(entry.quantity) ?? 1;
  return createPrice(
    {
      itemId: item?.id ?? null,
      itemName: item?.name ?? entry.itemName,
      productId: product?.id ?? null,
      marketId: entry.marketId,
      cents: entry.cents,
      per: entry.per,
      quantity,
      kind,
      happenedOn: entry.happenedOn,
      expiresOn: kind === 'cart' ? entry.expiresOn || null : null,
      purchaseId: null,
    },
    { id: newId(), now },
  );
}

/** "Só anotar o preço": não mexe na despensa nem na lista. */
export function notePrice(entry: Entry, data: Data, context: Context): Changes {
  const item = itemFor(entry, data.items);
  const { product, created } = productFor(entry, item?.name ?? entry.itemName, data.products, context);
  return {
    products: created && product ? [product] : [],
    prices: [priceFrom(entry, 'seen', item, product, context)],
  };
}

/** Põe no carrinho: o item entra na lista (criado, se preciso) já marcado. */
export function addToCart(entry: Entry, data: Data, context: Context): Changes {
  const { newId, now } = context;
  let item = itemFor(entry, data.items);
  if (!item) {
    const hint = guess(entry.itemName);
    const sector = entry.product?.sector ?? hint?.sector;
    item = createItem(
      {
        name: entry.itemName,
        ...(hint && { location: hint.location }),
        ...(sector && { sector: sector as Item['sector'] }),
        status: 'falta',
      },
      { id: newId(), now },
    );
  }
  const marked = updateItem(item, { onList: true, checked: true }, now);
  const { product, created } = productFor(entry, marked.name, data.products, context);
  return {
    items: [marked],
    products: created && product ? [product] : [],
    prices: [priceFrom(entry, 'cart', marked, product, context)],
  };
}

/** Marcar ou desmarcar na lista. Desmarcar guarda o preço como "anotado". */
export function setInCart(item: Item, checked: boolean, prices: Price[], now?: number): Changes {
  return {
    items: [updateItem(item, { checked }, now)],
    prices: checked
      ? []
      : cartOf(prices)
          .filter((p) => p.itemId === item.id)
          .map((p) => updatePrice(p, { kind: 'seen', expiresOn: null }, now)),
  };
}

/** Tira uma linha do carrinho; se era a última do item, ele volta a ficar desmarcado. */
export function removeFromCart(price: Price, items: Item[], prices: Price[], now?: number): Changes {
  const others = cartOf(prices).some((p) => p.id !== price.id && p.itemId === price.itemId);
  const item = alive(items).find((i) => i.id === price.itemId);
  return {
    items: item && !others ? [updateItem(item, { checked: false }, now)] : [],
    prices: [updatePrice(price, { kind: 'seen', expiresOn: null }, now)],
  };
}

const finishing = (items: Item[], prices: Price[]) => {
  const inCart = new Set(cartOf(livePrices(prices)).map((p) => p.itemId));
  return alive(items).filter((i) => inCart.has(i.id) || (i.checked && isOnList(i)));
};

/** Itens desta compra que ainda tinham quantidade ou validade em casa: perguntar antes de somar. */
export function leftovers(items: Item[], prices: Price[]) {
  const counted = new Set(cartOf(livePrices(prices)).map((p) => p.itemId));
  return finishing(items, prices).filter(
    (i) => i.expiresOn !== null || (i.quantity !== null && counted.has(i.id)),
  );
}

const PERISHABLE: readonly SectorId[] = ['hortifruti', 'acougue', 'frios', 'padaria'];

/** Perecíveis desta compra que voltariam para casa sem validade, e por isso sem alerta. */
export function withoutExpiry(items: Item[], prices: Price[]) {
  const dated = new Set(cartOf(livePrices(prices)).flatMap((p) => (p.expiresOn ? [p.itemId] : [])));
  return finishing(items, prices).filter(
    (i) => PERISHABLE.includes(i.sector) && i.location !== 'freezer' && !dated.has(i.id),
  );
}

/** Soma o que havia com o que foi comprado. null: medidas que não se comparam (fica para conferir). */
function together(old: Item, quantity: number | null, unit: Item['unit']) {
  if (old.quantity === null) return { quantity, unit };
  const factor = old.unit === unit ? 1 : old.unit === 'g' && unit === 'kg' ? 0.001 : null;
  if (quantity === null || factor === null) return { quantity: null, unit: null };
  return { quantity: Math.round((old.quantity * factor + quantity) * 1000) / 1000, unit };
}

/**
 * Finaliza a feira: o que está marcado (ou no carrinho) volta para casa, com a quantidade e a
 * validade informadas, e os preços do carrinho viram compra. `keep` são os itens que a pessoa confirmou que
 * ainda tinha em casa: a quantidade soma e vale a validade mais próxima. `expires` são as validades
 * informadas na hora de finalizar, por item.
 */
export function finishShopping(
  items: Item[],
  prices: Price[],
  {
    purchaseId,
    today,
    now,
    keep,
    expires,
  }: {
    purchaseId: string;
    today: string;
    now?: number;
    keep?: Set<string>;
    expires?: ReadonlyMap<string, string>;
  },
): Changes & { items: Item[]; prices: Price[] } {
  const cart = cartOf(livePrices(prices));
  const inCart = new Set(cart.map((p) => p.itemId));
  const marked = alive(items).map((i) =>
    inCart.has(i.id) && !(i.checked && isOnList(i)) ? updateItem(i, { onList: true, checked: true }, now) : i,
  );
  const stored = finishPurchase(marked, now).map((item) => {
    const lines = cart.filter((p) => p.itemId === item.id);
    const old = keep?.has(item.id) ? items.find((i) => i.id === item.id)! : null;
    const dates = [...lines.map((p) => p.expiresOn), old?.expiresOn, expires?.get(item.id)]
      .flatMap((d) => d ?? [])
      .sort();
    const expiresOn = dates[0] ?? null;
    // Sem quantidade comprada não há como somar: fica "Tem" sem quantidade.
    if (!lines.length) return expiresOn ? updateItem(item, { expiresOn }, now) : item;
    const sameUnit = lines.every((p) => p.per === lines[0]!.per);
    const quantity = sameUnit
      ? Math.round(lines.reduce((total, p) => total + p.quantity, 0) * 1000) / 1000
      : null;
    const bought = { quantity, unit: lines[0]!.per };
    // Comprou menos que o mínimo: continua na lista.
    return applyMinimum(
      updateItem(item, { ...(old ? together(old, quantity, bought.unit) : bought), expiresOn }, now),
    );
  });
  return {
    items: stored,
    prices: cart.map((p) => updatePrice(p, { kind: 'bought', happenedOn: today, purchaseId }, now)),
  };
}
