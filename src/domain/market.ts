// Cadastro de mercados, produtos e preços, com as validações.
import { z } from 'zod';
import { normalize } from './catalog';
import { isValidDate } from './dates';
import { BRAND_MAX, NAME_MAX, parseQuantity, stamp } from './items';
import { SECTOR_IDS, cleanSectorOrder, type SectorId } from './sectors';
import {
  MARKET_KINDS,
  PRICE_KINDS,
  PRICE_UNITS,
  SIZE_UNITS,
  type Market,
  type Price,
  type Product,
} from './types';

export const MARKET_NAME_MAX = 40;
export const PRODUCT_NAME_MAX = 80;
export const MARKET_KIND_NAMES = { loja: 'Loja física', online: 'Online' } as const;

const text = (max: number, empty: string) =>
  z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(1, empty).max(max, `Use no máximo ${max} letras.`));

const date = z.string().refine(isValidDate, 'Data inválida.');

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? 'Dados inválidos.');
  return result.data;
}

const marketSchema = z.object({
  name: text(MARKET_NAME_MAX, 'Dê um nome ao mercado.'),
  kind: z.enum(MARKET_KINDS, 'Escolha o tipo de mercado.'),
});
export type MarketInput = { name: string; kind?: string };

interface Creation {
  id: string;
  now?: number;
}

export function createMarket(input: MarketInput, { id, now = Date.now() }: Creation): Market {
  const data = parse(marketSchema, { kind: 'loja', ...input });
  return { ...data, sectorOrder: null, id, deletedAt: null, changedAt: stamp(null, now) };
}

export function updateMarket(market: Market, patch: Partial<MarketInput>, now = Date.now()): Market {
  const data = parse(marketSchema, { ...market, ...patch });
  return { ...market, ...data, changedAt: stamp(market.changedAt, now) };
}

/** null volta à ordem comum. */
export const setSectorOrder = (market: Market, order: SectorId[] | null, now = Date.now()): Market => ({
  ...market,
  sectorOrder: cleanSectorOrder(order),
  changedAt: stamp(market.changedAt, now),
});

export const findMarket = (markets: Market[], name: string) =>
  markets.find((m) => !m.deletedAt && normalize(m.name) === normalize(name)) ?? null;

const productSchema = z.object({
  barcode: z
    .string()
    .regex(/^\d{8,14}$/, 'Código de barras inválido.')
    .nullable(),
  name: text(PRODUCT_NAME_MAX, 'Dê um nome ao produto.'),
  itemName: text(NAME_MAX, 'Informe o tipo do item.'),
  brand: z
    .string()
    .trim()
    .max(BRAND_MAX, `Use no máximo ${BRAND_MAX} letras na marca.`)
    .nullable()
    .transform((s) => s || null),
  sector: z.enum(SECTOR_IDS, 'Escolha o setor.'),
});

export interface ProductInput {
  barcode?: string | null;
  name?: string;
  itemName: string;
  brand?: string | null;
  sector?: string;
  size?: number | string | null;
  sizeUnit?: string | null;
}

function parseSize(input: ProductInput): Pick<Product, 'size' | 'sizeUnit'> {
  let size: number | null;
  try {
    size = parseQuantity(input.size);
  } catch {
    throw new Error('Tamanho inválido. Use um número, por exemplo 500 ou 1,5.');
  }
  if (size === null || size === 0) return { size: null, sizeUnit: null };
  const sizeUnit = SIZE_UNITS.find((u) => u === input.sizeUnit);
  if (!sizeUnit) throw new Error('Escolha a medida do tamanho.');
  return { size, sizeUnit };
}

export function createProduct(input: ProductInput, { id, now = Date.now() }: Creation): Product {
  const data = parse(productSchema, {
    barcode: input.barcode || null,
    name: (input.name || [input.itemName, input.brand].filter(Boolean).join(' ')).slice(0, PRODUCT_NAME_MAX),
    itemName: input.itemName,
    brand: input.brand ?? null,
    sector: input.sector ?? 'mercearia',
  });
  return { ...data, ...parseSize(input), id, deletedAt: null, changedAt: stamp(null, now) };
}

/** O mesmo produto: pelo código de barras ou, sem código, por tipo, marca e tamanho. */
export function findProduct(products: Product[], input: ProductInput): Product | null {
  const alive = products.filter((p) => !p.deletedAt);
  if (input.barcode) return alive.find((p) => p.barcode === input.barcode) ?? null;
  const wanted = parseSize(input);
  return (
    alive.find(
      (p) =>
        !p.barcode &&
        normalize(p.itemName) === normalize(input.itemName) &&
        normalize(p.brand) === normalize(input.brand) &&
        p.size === wanted.size &&
        p.sizeUnit === wanted.sizeUnit,
    ) ?? null
  );
}

/**
 * Que tipo da casa um nome de produto lembra ("Leite Condensado Moça" é "Leite condensado").
 * Vale o nome conhecido mais longo contido nele.
 */
export function suggestType(productName: string, knownTypes: string[]): string {
  const text = ` ${normalize(productName)} `;
  const found = knownTypes
    .filter((name) => normalize(name) && text.includes(` ${normalize(name)} `))
    .sort((a, b) => b.length - a.length)[0];
  return (found ?? productName.trim()).slice(0, NAME_MAX);
}

export const sizeLabel = (product: Pick<Product, 'size' | 'sizeUnit'>) =>
  product.size === null
    ? ''
    : `${product.size.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${product.sizeUnit}`;

/** "Marca A · 300 g" */
export const productDetail = (product: Product | null) =>
  product ? [product.brand, sizeLabel(product)].filter(Boolean).join(' · ') : '';

const priceSchema = z.object({
  itemId: z.string().nullable(),
  itemName: text(NAME_MAX, 'Informe o tipo do item.'),
  productId: z.string().nullable(),
  marketId: z.string().min(1, 'Escolha o mercado.'),
  cents: z.number().int().min(1, 'Informe o preço.').max(100_000_000, 'Preço alto demais.'),
  per: z.enum(PRICE_UNITS),
  quantity: z.number().positive('Informe a quantidade.').max(999_999, 'Quantidade alta demais.'),
  kind: z.enum(PRICE_KINDS),
  happenedOn: date,
  expiresOn: date.nullable(),
  purchaseId: z.string().nullable(),
});

export type PriceData = z.input<typeof priceSchema>;

export function createPrice(data: PriceData, { id, now = Date.now() }: Creation): Price {
  return { ...parse(priceSchema, data), id, deletedAt: null, changedAt: stamp(null, now) };
}

export const updatePrice = (price: Price, patch: Partial<PriceData>, now = Date.now()): Price => ({
  ...price,
  ...parse(priceSchema, { ...price, ...patch }),
  changedAt: stamp(price.changedAt, now),
});
