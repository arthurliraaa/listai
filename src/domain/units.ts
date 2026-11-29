// Medidas de receita e conversões. Medidas caseiras seguem o padrão brasileiro
// (xícara de chá 240 ml, copo americano 200 ml, colher de sopa 15 ml, colher de chá 5 ml).
import { normalize } from './catalog';

export const RECIPE_UNITS = [
  'un',
  'g',
  'kg',
  'ml',
  'L',
  'xícara',
  'copo',
  'colher de sopa',
  'colher de chá',
  'dente',
  'pitada',
  'pacote',
  'caixa',
  'lata',
  'pote',
  'garrafa',
  'sachê',
] as const;
export type RecipeUnit = (typeof RECIPE_UNITS)[number];

const PLURALS: Partial<Record<string, string>> = {
  xícara: 'xícaras',
  copo: 'copos',
  'colher de sopa': 'colheres de sopa',
  'colher de chá': 'colheres de chá',
  dente: 'dentes',
  pitada: 'pitadas',
  pacote: 'pacotes',
  caixa: 'caixas',
  lata: 'latas',
  pote: 'potes',
  garrafa: 'garrafas',
  sachê: 'sachês',
  rolo: 'rolos',
};

const GRAMS: Partial<Record<string, number>> = { g: 1, kg: 1000 };
export const MILLILITERS: Partial<Record<string, number>> = {
  ml: 1,
  L: 1000,
  xícara: 240,
  copo: 200,
  'colher de sopa': 15,
  'colher de chá': 5,
};

/** Uma quantidade em unidade de base: gramas, mililitros ou contagem. */
export type Amount =
  { dim: 'mass' | 'volume'; value: number } | { dim: 'count'; value: number; unit: string };

/** null para o que não dá para medir (pitada). */
export function amountOf(quantity: number, unit: string): Amount | null {
  if (unit === 'pitada') return null;
  const grams = GRAMS[unit];
  if (grams) return { dim: 'mass', value: quantity * grams };
  const volume = MILLILITERS[unit];
  if (volume) return { dim: 'volume', value: quantity * volume };
  return { dim: 'count', value: quantity, unit };
}

// Gramas por mililitro, aproximados. O primeiro nome que começa igual vale; os mais específicos vêm antes.
const DENSITIES: [string, number][] = [
  ['farinha de trigo', 0.5],
  ['farinha de mandioca', 0.65],
  ['farinha de rosca', 0.45],
  ['farinha', 0.5],
  ['acucar mascavo', 0.63],
  ['acucar de confeiteiro', 0.58],
  ['acucar', 0.75],
  ['arroz', 0.83],
  ['feijao', 0.8],
  ['fuba', 0.55],
  ['amido de milho', 0.5],
  ['maisena', 0.5],
  ['polvilho', 0.55],
  ['aveia', 0.36],
  ['cacau', 0.38],
  ['chocolate em po', 0.42],
  ['achocolatado', 0.5],
  ['coco ralado', 0.35],
  ['leite condensado', 1.3],
  ['leite em po', 0.45],
  ['creme de leite', 1],
  ['leite', 1.03],
  ['agua', 1],
  ['oleo', 0.9],
  ['azeite', 0.91],
  ['manteiga', 0.83],
  ['margarina', 0.83],
  ['mel', 1.4],
  ['sal', 1.2],
  ['fermento quimico', 0.9],
  ['fermento em po', 0.9],
  ['fermento biologico', 0.65],
];

export function densityOf(name: string): number | null {
  const text = `${normalize(name)} `;
  return DENSITIES.find(([key]) => text.startsWith(`${key} `))?.[1] ?? null;
}

/** Converte entre peso e volume quando se sabe a densidade; null quando não dá. */
export function convert(amount: Amount, dim: 'mass' | 'volume', density: number | null): number | null {
  if (amount.dim === 'count') return null;
  if (amount.dim === dim) return amount.value;
  if (!density) return null;
  return dim === 'mass' ? amount.value * density : amount.value / density;
}

const number = (value: number, digits = 2) =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: digits });

export const unitName = (unit: string, quantity: number) => (quantity >= 2 && PLURALS[unit]) || unit;

/** "300 g", "1,5 kg", "2 L", "3 un" */
export function formatAmount(amount: Amount): string {
  if (amount.dim === 'count') return `${number(amount.value)} ${unitName(amount.unit, amount.value)}`;
  const [small, big] = amount.dim === 'mass' ? ['g', 'kg'] : ['ml', 'L'];
  return amount.value >= 1000
    ? `${number(amount.value / 1000)} ${big}`
    : `${number(amount.value, amount.value < 10 ? 1 : 0)} ${small}`;
}

/** "2 xícaras", "1 colher de chá", "a gosto" */
export const formatMeasure = (quantity: number | null, unit: string | null) =>
  quantity === null || !unit ? 'a gosto' : `${number(quantity)} ${unitName(unit, quantity)}`;

/**
 * O equivalente de uma medida caseira: "480 ml, cerca de 240 g".
 * Vazio quando a medida já é em peso, volume métrico ou contagem.
 */
export function equivalence(quantity: number | null, unit: string | null, name: string): string {
  if (quantity === null || !unit || !MILLILITERS[unit] || unit === 'ml' || unit === 'L') return '';
  const volume: Amount = { dim: 'volume', value: quantity * MILLILITERS[unit] };
  const density = densityOf(name);
  // Líquidos são comprados por volume; o peso só ajuda no que é seco ou cremoso.
  const grams = density && density < 0.85 ? convert(volume, 'mass', density) : null;
  return [
    formatAmount(volume),
    grams ? `cerca de ${formatAmount({ dim: 'mass', value: Math.round(grams) })}` : '',
  ]
    .filter(Boolean)
    .join(', ');
}
