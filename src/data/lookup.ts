// Única parte do app que fala com o Open Food Facts: o nome de um produto pelo código de barras.
// Só o código é enviado. Dados sob a licença ODbL, com a fonte citada na tela.
import { z } from 'zod';
import type { SizeUnit } from '../domain/types';

const ADDRESS = 'https://world.openfoodfacts.org/api/v3/product';
const FIELDS = 'product_name,product_name_pt,brands,product_quantity,product_quantity_unit';
const UNITS: Record<string, SizeUnit> = { g: 'g', kg: 'kg', ml: 'ml', l: 'L' };

const answer = z.object({
  product: z.object({
    product_name: z.string().optional(),
    product_name_pt: z.string().optional(),
    brands: z.string().optional(),
    product_quantity: z.union([z.number(), z.string()]).optional(),
    product_quantity_unit: z.string().optional(),
  }),
});

export interface FoundProduct {
  name: string;
  brand: string | null;
  size: number | null;
  sizeUnit: SizeUnit | null;
}

/** unavailable: sem conexão ou o serviço não respondeu. */
export type Lookup =
  { status: 'found'; product: FoundProduct } | { status: 'missing' } | { status: 'unavailable' };

export async function lookupBarcode(code: string, request: typeof fetch = fetch): Promise<Lookup> {
  try {
    const response = await request(`${ADDRESS}/${encodeURIComponent(code)}.json?fields=${FIELDS}`, {
      signal: AbortSignal.timeout(7000),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (response.status === 404) return { status: 'missing' };
    if (!response.ok) return { status: 'unavailable' };
    const parsed = answer.safeParse(await response.json());
    if (!parsed.success) return { status: 'missing' };
    const data = parsed.data.product;
    const name = (data.product_name_pt || data.product_name || '').trim().slice(0, 80);
    if (!name) return { status: 'missing' };
    const size = Math.round(Number(data.product_quantity) * 1000) / 1000;
    const sizeUnit = UNITS[(data.product_quantity_unit ?? '').toLowerCase()] ?? null;
    const known = sizeUnit !== null && size > 0 && size < 1_000_000;
    return {
      status: 'found',
      product: {
        name,
        brand: data.brands?.split(',')[0]?.trim().slice(0, 40) || null,
        size: known ? size : null,
        sizeUnit: known ? sizeUnit : null,
      },
    };
  } catch {
    return { status: 'unavailable' };
  }
}
