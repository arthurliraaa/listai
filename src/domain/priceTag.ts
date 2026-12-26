// O texto lido numa etiqueta de prateleira vira candidatos a preço.
import { parsePrice } from './money';
import type { PriceUnit } from './types';

export interface TagLine {
  text: string;
  /** Altura da linha na foto: o preço costuma ser o maior texto da etiqueta. */
  height: number;
}

export interface TagPrice {
  cents: number;
  per: PriceUnit;
}

// "4,29", "4 ,29", "8.99" e "1.234,56". Nunca um pedaço de data, código ou porcentagem.
const PRICE = /(?<![\d.,/])(\d{1,3}(?:\.\d{3})+|\d+)(\s?,\s?|\.)(\d{2})(?!\d|[.,/]\d|\s?%)/g;
const CURRENCY = /(R\s?[$S5]|RS)\s*$/i;
/** Número com medida e sem "R$" é o tamanho da embalagem. */
const SIZE = /^\s?(kg|g|mg|ml|l|lt|litros?|cm|m)\b/i;
// A leitura costuma trocar a barra por "I", "l" ou "|".
/** Preço de referência por litro ou por 100 g: não é o que se paga. */
const REFERENCE = /^\s*([/|il]|por\s)\s*(l|lt|litros?|ml|m|g|100\s?(g|ml))\b/i;
const PER_KG = /^\s*([/|il]|por\s|o\s)\s*(kg|quilo)\b/i;
/** Uma linha sem preço que diz que a etiqueta é por quilo. */
const KG_LINE = /([/|]|\bi|\bl|por|do|o)\s*(kg|quilo)\b/i;

export function tagPrices(lines: TagLine[]): TagPrice[] {
  const found: (TagPrice & { height: number; explicit: boolean })[] = [];
  let byKg = false;
  for (const { text, height } of lines) {
    const matches = [...text.matchAll(PRICE)];
    if (!matches.length && KG_LINE.test(text)) byKg = true;
    for (const match of matches) {
      const rest = text.slice(match.index + match[0].length);
      if (SIZE.test(rest) && !CURRENCY.test(text.slice(0, match.index))) continue;
      if (REFERENCE.test(rest)) continue;
      const cents = parsePrice(`${match[1]!.replace(/\./g, '')},${match[3]}`);
      if (!cents) continue;
      const explicit = PER_KG.test(rest);
      found.push({ cents, per: explicit ? 'kg' : 'un', height, explicit });
    }
  }
  found.sort((a, b) => b.height - a.height);
  return found
    .filter((p, i) => found.findIndex((other) => other.cents === p.cents) === i)
    .map(({ cents, per, explicit }) => ({ cents, per: explicit || !byKg ? per : 'kg' }));
}
