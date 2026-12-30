// Receitas: cadastro, leitura de uma linha de ingrediente, conferência com a despensa, compra do que
// falta e baixa do que foi usado. Funções puras.
import { z } from 'zod';
import { guess, normalize } from './catalog';
import { createEvent } from './events';
import { ENGLISH_UNITS, translateIngredient } from './english';
import { NAME_MAX, alive, createItem, expiryInfo, isOnList, setStatus, stamp, updateItem } from './items';
import { applyMinimum } from './minimum';
import { sizeLabel } from './market';
import { byId, latestFirst, pricesFor, productOf, reference } from './prices';
import type { Ingredient, Item, Price, Product, Recipe, StockEvent } from './types';
import {
  RECIPE_UNITS,
  amountOf,
  convert,
  densityOf,
  formatAmount,
  type Amount,
  type RecipeUnit,
} from './units';

export const RECIPE_NAME_MAX = 80;
export const SERVINGS_MAX = 40;
export const STEPS_MAX = 5000;
export const INGREDIENTS_MAX = 60;
export const NOTE_MAX = 120;
const QUANTITY_MAX = 100_000;

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');
const optional = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} letras em ${label}.`)
    .nullable()
    .transform((s) => s || null);

const ingredient = z.object({
  name: z
    .string()
    .transform(clean)
    .pipe(
      z
        .string()
        .min(1, 'Há um ingrediente sem nome.')
        .max(NAME_MAX, `Use no máximo ${NAME_MAX} letras no ingrediente.`),
    ),
  quantity: z
    .number()
    .positive('Quantidade de ingrediente inválida.')
    .max(QUANTITY_MAX, 'Quantidade de ingrediente alta demais.')
    .nullable(),
  unit: z.enum(RECIPE_UNITS, 'Escolha a medida.').nullable(),
});

const schema = z.object({
  name: z
    .string()
    .transform(clean)
    .pipe(
      z
        .string()
        .min(1, 'Dê um nome à receita.')
        .max(RECIPE_NAME_MAX, `Use no máximo ${RECIPE_NAME_MAX} letras no nome.`),
    ),
  servings: optional(SERVINGS_MAX, '"rende"'),
  steps: optional(STEPS_MAX, 'modo de preparo'),
  ingredients: z
    .array(ingredient)
    .min(1, 'Adicione pelo menos um ingrediente.')
    .max(INGREDIENTS_MAX, `Use no máximo ${INGREDIENTS_MAX} ingredientes.`),
});

export type RecipeInput = {
  name: string;
  servings?: string | null;
  steps?: string | null;
  ingredients: Ingredient[];
};

function validate(input: RecipeInput) {
  const result = schema.safeParse({ servings: null, steps: null, ...input });
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? 'Dados inválidos.');
  // Sem quantidade não há medida, e quantidade sem medida é contagem.
  const ingredients = result.data.ingredients.map((i) => ({
    ...i,
    unit: i.quantity === null ? null : (i.unit ?? 'un'),
  }));
  return { ...result.data, ingredients };
}

export const createRecipe = (
  input: RecipeInput,
  { id, now = Date.now() }: { id: string; now?: number },
): Recipe => ({
  ...validate(input),
  id,
  deletedAt: null,
  changedAt: stamp(null, now),
});

export const updateRecipe = (recipe: Recipe, input: RecipeInput, now = Date.now()): Recipe => ({
  ...recipe,
  ...validate(input),
  changedAt: stamp(recipe.changedAt, now),
});

/** O que vem do servidor pode ter sido gravado por outra versão: só passa o que tem a forma certa. */
export function cleanIngredients(value: unknown): Ingredient[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    const r = raw as Partial<Ingredient> | null;
    if (!r || typeof r.name !== 'string' || !r.name.trim()) return [];
    const quantity = typeof r.quantity === 'number' && r.quantity > 0 ? r.quantity : null;
    const unit = RECIPE_UNITS.find((u) => u === r.unit) ?? 'un';
    return [{ name: r.name, quantity, unit: quantity === null ? null : unit }];
  });
}

// Leitura de uma linha escrita como nas receitas -------------------------------------------------

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, três: 3, meio: 0.5, meia: 0.5, one: 1, two: 2, three: 3,
}; // prettier-ignore

const QUANTITIES: [RegExp, (m: RegExpExecArray) => number][] = [
  // "1 e 1/2", "1 1/2", "1 and 1/2", "1-1/2", "1 e meia"
  [/^(\d+)(?:\s+(?:e|and)\s+|\s+|-)(\d+)\/(\d+)/, (m) => Number(m[1]) + Number(m[2]) / Number(m[3])],
  [/^(\d+)\s*(?:(?:e|and)\s+)?(½|¼|¾|⅓|⅔)/, (m) => Number(m[1]) + FRACTIONS[m[2]!]!],
  [/^(\d+)\s+e\s+mei[ao](?=\s|$)/, (m) => Number(m[1]) + 0.5],
  [/^(\d+)\/(\d+)/, (m) => Number(m[1]) / Number(m[2])],
  [/^(½|¼|¾|⅓|⅔)/, (m) => FRACTIONS[m[1]!]!],
  [new RegExp(`^(${NUMBER})`), (m) => Number(m[1]!.replace(',', '.'))],
  // "half a cup", "half cup"
  [/^half(?:\s+an?)?(?=\s)/i, () => 0.5],
  // "a pinch of salt", "an egg" só vale com uma medida logo depois: sozinho, "a" é só um artigo
  [/^an?\s+(?=(?:pinch|dash|stick|cup|can|clove|package|jar|bottle)(?:es|s)?\b)/i, () => 1],
  [/^(um|uma|dois|duas|três|meio|meia|one|two|three)(?=\s)/i, (m) => WORDS[m[1]!.toLowerCase()]!],
];

const END = String.raw`\.?(?=\s|$|\()`;
// "(chá)", "(de chá)" ou "de chá de ..." fazem parte da medida; em "xícara de chá preto", o chá é o ingrediente.
const CUP = String.raw`(?:\s*\(\s*(?:de\s+)?ch[áa]\s*\)|\s+de\s+ch[áa](?=\s+d[eoa]\s))?`;
const UNIT_WORDS: [string, RecipeUnit][] = [
  [String.raw`colher(?:es)?\s*\(?\s*(?:de\s+)?(?:ch[áa]|sobremesa)\s*\)?`, 'colher de chá'],
  [String.raw`colher(?:es)?(?:\s*\(?\s*(?:de\s+)?sopa\s*\)?)?`, 'colher de sopa'],
  [String.raw`x[íi]c(?:aras?)?${CUP}`, 'xícara'],
  [String.raw`copos?(?:\s+americanos?)?`, 'copo'],
  [String.raw`(?:kg|quilos?|quilogramas?)`, 'kg'],
  [String.raw`(?:g|gr|gramas?)`, 'g'],
  [String.raw`(?:ml|mililitros?)`, 'ml'],
  [String.raw`(?:l|lt|litros?)`, 'L'],
  [String.raw`dentes?`, 'dente'],
  [String.raw`pitadas?`, 'pitada'],
  [String.raw`pacotes?`, 'pacote'],
  [String.raw`caix(?:a|as|inha|inhas)`, 'caixa'],
  [String.raw`lat(?:a|as|inha|inhas)`, 'lata'],
  [String.raw`potes?`, 'pote'],
  [String.raw`garrafas?`, 'garrafa'],
  [String.raw`(?:sach[êe]s?|envelopes?)`, 'sachê'],
  [String.raw`(?:unidades?|und?)`, 'un'],
];
const UNIT_PATTERNS = UNIT_WORDS.map(([words, unit]) => [new RegExp(`^${words}${END}`, 'i'), unit] as const);

const ENGLISH_UNIT_PATTERNS = ENGLISH_UNITS.map(
  ([words, convert, measure]) => [new RegExp(`^${words}${END}`, 'i'), convert, measure] as const,
);

const capital = (s: string) => s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1);

/** A quantidade digitada sozinha: "2", "1,5", "1/2", "1 1/2", "½". Vazio é "a gosto". */
export function parseAmountText(text: string): number | null {
  const value = clean(text);
  if (!value) return null;
  for (const [pattern, read] of QUANTITIES) {
    const found = pattern.exec(value);
    const result = found && found[0].trim() === value ? Math.round(read(found) * 1000) / 1000 : 0;
    if (result > 0 && Number.isFinite(result)) return result;
  }
  throw new Error(`Quantidade inválida: "${value}". Use um número, como 2, 1,5 ou 1/2.`);
}

const PREPARATION =
  /,\s*(?:(?:descascad|picad|cortad|ralad|fatiad|derretid|amolecid|peneirad|batid|amassad|moíd)[oa]s?|sem (?:caroços?|sementes?|casca)|em (?:cubos|fatias|rodelas|pedaços))(?!\p{L}).*$/iu;

/** "2 xícaras de farinha de trigo" vira quantidade 2, medida xícara e nome "Farinha de trigo". */
export function parseIngredient(line: string): Ingredient {
  let rest = clean(line.replace(/^\s*[-•*·]\s*/, ''));
  const taste = /(?:\s+a\s+gosto|[\s,]+to\s+taste)\.?$/i;
  if (taste.test(rest)) {
    const name = rest.replace(taste, '').replace(/[\s,]+$/, '');
    return { name: translateIngredient(name) ?? capital(name), quantity: null, unit: null };
  }

  let quantity: number | null = null;
  for (const [pattern, value] of QUANTITIES) {
    const found = pattern.exec(rest);
    if (!found) continue;
    quantity = Math.round(value(found) * 1000) / 1000;
    rest = rest.slice(found[0].length).trim();
    break;
  }
  let unit: RecipeUnit | null = null;
  if (quantity !== null) {
    for (const [pattern, found] of UNIT_PATTERNS) {
      const match = pattern.exec(rest);
      if (!match) continue;
      unit = found;
      rest = rest.slice(match[0].length).trim();
      break;
    }
    // Medidas americanas viram as do app: "2 cups" = 2 xícaras, "8 oz" = 225 g.
    let weighable = false;
    if (!unit) {
      for (const [pattern, convert, measure] of ENGLISH_UNIT_PATTERNS) {
        const match = pattern.exec(rest);
        if (!match) continue;
        ({ quantity, unit } = convert(quantity));
        weighable = measure;
        rest = rest.slice(match[0].length).trim();
        break;
      }
    }
    unit ??= 'un';
    // "1 cup (120 g) flour": o peso entre parênteses é mais exato que a xícara.
    const metric = /^\(\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\.?\s*\)\s*/i.exec(rest);
    if (metric) {
      if (weighable) {
        quantity = Math.round(Number(metric[1]!.replace(',', '.')) * 1000) / 1000;
        unit = ({ kg: 'kg', g: 'g', ml: 'ml', l: 'L' } as const)[
          metric[2]!.toLowerCase() as 'kg' | 'g' | 'ml' | 'l'
        ];
      }
      rest = rest.slice(metric[0].length).trim();
    } else {
      // Outra observação logo depois da medida, como "1 can (14 oz) tomato sauce": sai do nome.
      rest = rest.replace(/^\([^()]*\)\s*/, '');
    }
  }
  // Tira o "de" e observações entre parênteses no fim: "1 sachê de fermento (10 g)".
  const name = rest
    .replace(/^(?:de|da|do|of)\s+/i, '')
    .replace(/\s*\([^()]*\)\s*$/, '')
    // "maçãs, descascadas e sem caroço": o preparo não muda o que comprar.
    .replace(PREPARATION, '')
    .replace(/[.;,]+$/, '')
    .trim();
  // Nome em inglês conhecido vira o do mercado daqui; o resto fica como foi escrito.
  const shown = translateIngredient(name) ?? capital(name);
  if (!quantity)
    return { name: translateIngredient(name) ?? capital(name || clean(line)), quantity: null, unit: null };
  return { name: shown, quantity, unit };
}

// Conferência com a despensa ---------------------------------------------------------------------

/** "Limões" e "limão", "ovos" e "ovo" são o mesmo ingrediente. */
export const sameName = (name: string) =>
  normalize(name)
    .split(' ')
    .map((w) => (w.length > 3 ? w.replace(/(?:oes|aes)$/, 'ao').replace(/s$/, '') : w))
    .join(' ');

export const matchItem = (items: Item[], name: string) => {
  const wanted = sameName(name);
  return alive(items).find((i) => sameName(i.name) === wanted) ?? null;
};

const FREE = ['agua', 'agua morna', 'agua quente', 'agua fria', 'agua filtrada', 'agua gelada', 'gelo'];

/** have: tem; short: tem menos do que pede; missing: falta; check: conferir; free: não se controla. */
export type Availability = 'have' | 'short' | 'missing' | 'check' | 'free';

export interface Purchase {
  /** "2 × 1 kg", "300 g", "3 un" */
  label: string;
  /** null quando não há preço que sirva de base. */
  cents: number | null;
}

export interface Line {
  name: string;
  /** Como a receita pede, já na quantidade escolhida. */
  parts: { quantity: number | null; unit: RecipeUnit | null }[];
  need: Amount | null;
  item: Item | null;
  state: Availability;
  /** Quanto falta, quando só falta uma parte. */
  short: Amount | null;
  /** Por que precisa conferir. */
  reason: string;
  purchase: Purchase | null;
}

export interface Pantry {
  items: Item[];
  prices: Price[];
  products: Product[];
  today: string;
  marketId?: string | null;
}

/** Conteúdo de uma embalagem do item, conhecido pelo último produto com tamanho. */
function packageOf(prices: Price[], products: Map<string, Product>, marketId?: string | null) {
  const sized = prices.filter((p) => productOf(p, products)?.size);
  const ordered = [...sized].sort(
    (a, b) => Number(b.marketId === marketId) - Number(a.marketId === marketId) || latestFirst(a, b),
  );
  const price = ordered[0];
  if (!price) return null;
  const product = productOf(price, products)!;
  const amount = amountOf(product.size!, product.sizeUnit!)!;
  return { amount, price: price.per === 'un' ? price : null, label: sizeLabel(product) };
}
type Package = ReturnType<typeof packageOf>;

const PACKAGES = ['un', 'pacote', 'caixa', 'lata', 'pote', 'garrafa', 'sachê', 'rolo'];
/** "un" vale por qualquer embalagem; "dente" e "pitada" não. */
const sameCount = (a: string, b: string) =>
  a === b || (a === 'un' && PACKAGES.includes(b)) || (b === 'un' && PACKAGES.includes(a));

/** Expressa a quantidade na mesma base de "like"; null quando não dá para comparar. */
function express(amount: Amount, like: Amount, density: number | null, pack: Package): number | null {
  if (like.dim === 'count') {
    if (amount.dim === 'count') return sameCount(amount.unit, like.unit) ? amount.value : null;
    // Peso ou volume em número de embalagens.
    if (!pack || !PACKAGES.includes(like.unit) || pack.amount.dim === 'count') return null;
    const total = convert(amount, pack.amount.dim, density);
    return total === null ? null : total / pack.amount.value;
  }
  if (amount.dim !== 'count') return convert(amount, like.dim, density);
  // Embalagens em peso ou volume.
  if (!pack || !PACKAGES.includes(amount.unit)) return null;
  const one = convert(pack.amount, like.dim, density);
  return one === null ? null : one * amount.value;
}

const stockOf = (item: Item) => (item.quantity === null ? null : amountOf(item.quantity, item.unit ?? 'un'));

function planPurchase(
  short: Amount | null,
  pack: Package,
  price: Price | null,
  density: number | null,
): Purchase {
  if (short && pack) {
    const inPack = express(short, pack.amount, density, null);
    if (inPack !== null) {
      const count = Math.max(1, Math.ceil(inPack / pack.amount.value - 1e-9));
      return { label: `${count} × ${pack.label}`, cents: pack.price ? pack.price.cents * count : null };
    }
  }
  if (short && price?.per === 'kg') {
    const grams = convert(short, 'mass', density);
    if (grams !== null)
      return {
        label: formatAmount({ dim: 'mass', value: Math.ceil(grams) }),
        cents: Math.round((price.cents * grams) / 1000),
      };
  }
  if (short?.dim === 'count') {
    const count = Math.ceil(short.value - 1e-9);
    return {
      label: formatAmount({ ...short, value: count }),
      // "un" fica sem preço: o valor registrado pode ser de uma cartela ou de um maço.
      cents:
        price?.per === 'un' && short.unit !== 'un' && PACKAGES.includes(short.unit)
          ? price.cents * count
          : null,
    };
  }
  return { label: short ? formatAmount(short) : '', cents: null };
}

/** Quanto sobra do item, na unidade dele, depois de usar o que a linha pede. null se não dá para medir. */
export function leftAfter(line: Line, item: Item, pantry: Pantry): number | null {
  const stock = stockOf(item);
  if (!line.need || !stock) return null;
  const own = pricesFor(pantry.prices, { id: item.id, name: item.name }, pantry.items);
  const pack = packageOf(own, byId(pantry.products), pantry.marketId);
  const used = express(line.need, stock, densityOf(line.name), pack);
  // "used" está em gramas, ml ou contagem; volta para a unidade em que o item é guardado.
  return used === null ? null : item.quantity! - used / amountOf(1, item.unit ?? 'un')!.value;
}

/** "Comprar uma unidade": a embalagem que se costuma levar, ou uma unidade ao último preço por unidade. */
export function unitPurchase(name: string, count: number, pantry: Pantry): Purchase {
  const { items, prices, marketId } = pantry;
  const products = byId(pantry.products);
  const item = matchItem(items, name);
  const own = pricesFor(prices, { id: item?.id ?? null, name: item?.name ?? name }, items);
  const pack = packageOf(own, products, marketId);
  if (pack?.price) return { label: `${count} × ${pack.label}`, cents: pack.price.cents * count };
  const price = reference(own, { marketId, brand: item?.brand, products });
  return {
    label: formatAmount({ dim: 'count', value: count, unit: 'un' }),
    cents: price?.per === 'un' ? price.cents * count : null,
  };
}

/** Compara cada ingrediente com o que há em casa. O mesmo ingrediente citado duas vezes é somado. */
export function checkRecipe(recipe: Recipe, factor: number, pantry: Pantry): Line[] {
  const { items, prices, today, marketId } = pantry;
  const products = byId(pantry.products);

  const groups: { key: string; name: string; parts: Line['parts']; need: Amount | null }[] = [];
  for (const { name, quantity, unit } of recipe.ingredients) {
    const scaled = quantity === null ? null : Math.round(quantity * factor * 1000) / 1000;
    const need = scaled === null || !unit ? null : amountOf(scaled, unit);
    const key = sameName(name);
    const part = { quantity: scaled, unit };
    const same = groups.find((g) => g.key === key);
    if (!same) {
      groups.push({ key, name, parts: [part], need });
      continue;
    }
    const added = same.need && need ? express(need, same.need, densityOf(name), null) : null;
    if (same.need && added !== null) {
      same.need = { ...same.need, value: same.need.value + added };
      same.parts.push(part);
    } else if (!same.need && need) {
      same.need = need;
      same.parts.push(part);
    } else if (need) {
      // Medidas que não se somam ficam em linhas separadas.
      groups.push({ key, name, parts: [part], need });
    } else same.parts.push(part);
  }

  return groups.map(({ name, parts, need }) => {
    const item = matchItem(items, name);
    const base = { name, parts, need, item, short: null, reason: '', purchase: null };
    if (FREE.includes(normalize(name))) return { ...base, state: 'free' as const };

    const own = pricesFor(prices, { id: item?.id ?? null, name: item?.name ?? name }, items);
    const density = densityOf(name);
    const pack = packageOf(own, products, marketId);
    const price = reference(own, { marketId, brand: item?.brand, products });
    const buy = (short: Amount | null) => planPurchase(short, pack, price, density);

    if (!item || item.status === 'falta') return { ...base, state: 'missing' as const, purchase: buy(need) };
    if (item.expiresOn && item.expiresOn < today)
      return { ...base, state: 'check' as const, reason: 'está vencido' };

    const stock = stockOf(item);
    if (need && stock) {
      const have = express(stock, need, density, pack);
      if (have === null) return { ...base, state: 'check' as const, reason: 'medidas diferentes' };
      if (have >= need.value - 1e-6) return { ...base, state: 'have' as const };
      const short = { ...need, value: need.value - have };
      return { ...base, state: 'short' as const, short, purchase: buy(short) };
    }
    if (item.status === 'acabando') return { ...base, state: 'check' as const, reason: 'está acabando' };
    return { ...base, state: 'have' as const };
  });
}

export const toBuy = (lines: Line[]) => lines.filter((l) => l.state === 'missing' || l.state === 'short');

export function summary(lines: Line[]) {
  const buying = toBuy(lines);
  return {
    buying,
    check: lines.filter((l) => l.state === 'check').length,
    /** Soma do que tem preço conhecido. */
    cents: buying.reduce((total, l) => total + (l.purchase?.cents ?? 0), 0),
    unpriced: buying.filter((l) => !l.purchase?.cents).length,
  };
}

// Anotações da lista ------------------------------------------------------------------------------
// Cada item da lista guarda "quem pediu: quanto comprar", com um pedaço para cada receita ou feira.

const SEPARATOR = '; ';
export const noteParts = (current: string | null) => current?.split(SEPARATOR) ?? [];
export const isNoteOf = (part: string, name: string) => part === name || part.startsWith(`${name}:`);
export const noteFor = (name: string, label?: string) =>
  [name, label].filter(Boolean).join(': ').slice(0, NOTE_MAX);

/** Junta os pedaços de uma anotação. Se não couber, os mais antigos saem. */
export function joinNote(parts: string[]): string | null {
  const out = [...parts];
  while (out.join(SEPARATOR).length > NOTE_MAX) out.shift();
  return out.join(SEPARATOR) || null;
}

export const dropNote = (current: string | null, name: string) =>
  joinNote(noteParts(current).filter((part) => !isNoteOf(part, name)));

/** Troca o pedaço de `name` pela anotação nova, sem mexer nos outros. */
export const withNote = (current: string | null, name: string, note: string) =>
  joinNote([...noteParts(current).filter((part) => !isNoteOf(part, name)), note]);

/** Um item que entra direto na lista, como "em falta". */
export function newListItem(name: string, note: string, id: string, now?: number): Item {
  const hint = guess(name);
  const made = createItem(
    { name, ...(hint && { sector: hint.sector, location: hint.location }), status: 'falta' },
    { id, now },
  );
  return updateItem(made, { listNote: note }, now);
}

/** Coloca na lista o que falta, anotando a receita e quanto comprar. */
export function addMissingToList(
  recipe: Recipe,
  lines: Line[],
  { newId, now }: { newId: () => string; now?: number },
): Item[] {
  const changed = new Map<string, Item>();
  for (const line of toBuy(lines)) {
    // A mesma receita pode ter duas linhas do mesmo ingrediente, em medidas que não se somam.
    const existing = line.item ? (changed.get(line.item.id) ?? line.item) : null;
    const note = noteFor(recipe.name, line.purchase?.label);
    if (existing) {
      const listNote = withNote(existing.listNote, recipe.name, note);
      changed.set(existing.id, updateItem(existing, { onList: true, listNote }, now));
      continue;
    }
    const made = newListItem(line.name, note, newId(), now);
    changed.set(made.id, made);
  }
  return [...changed.values()];
}

/** O que falta já está na lista, anotado com a quantidade que a receita pede agora. */
export const alreadyListed = (recipe: Recipe, lines: Line[]) =>
  toBuy(lines).every(
    (line) =>
      line.item &&
      isOnList(line.item) &&
      noteParts(line.item.listNote).includes(noteFor(recipe.name, line.purchase?.label)),
  );

/** A receita que melhor aproveita o que está perto de vencer (e ainda não venceu). */
export function suggestRecipe(recipes: Recipe[], pantry: Pantry) {
  const options = recipes
    .filter((r) => !r.deletedAt)
    .flatMap((recipe) => {
      const lines = checkRecipe(recipe, 1, pantry);
      const expiring = lines
        .flatMap((line) => {
          const expiry = line.item && expiryInfo(line.item, pantry.today);
          return expiry?.alerting && expiry.days >= 0 ? [{ item: line.item!, expiry }] : [];
        })
        .sort((a, b) => a.expiry.days - b.expiry.days);
      const first = expiring[0];
      if (!first) return [];
      const pending = toBuy(lines).length + lines.filter((l) => l.state === 'check').length;
      return [{ recipe, ...first, uses: expiring.length, pending }];
    });
  return (
    options.sort((a, b) => b.uses - a.uses || a.pending - b.pending || a.expiry.days - b.expiry.days)[0] ??
    null
  );
}

/**
 * "Fiz a receita": desconta da despensa o que dá para medir. O resto fica como está e é devolvido
 * em "untouched" para a pessoa conferir.
 */
export function cookRecipe(
  lines: Line[],
  pantry: Pantry,
  { newId, now }: { newId: () => string; now?: number },
): { items: Item[]; events: StockEvent[]; untouched: string[] } {
  const changed = new Map<string, Item>();
  const events: StockEvent[] = [];
  const untouched: string[] = [];

  for (const line of lines) {
    if (line.state === 'free') continue;
    const item = line.item && (changed.get(line.item.id) ?? line.item);
    if (!item || item.status === 'falta') continue;
    const rest = leftAfter(line, item, pantry);
    if (rest === null) {
      untouched.push(item.name);
      continue;
    }
    const left = Math.round(rest * 100) / 100;
    const next =
      left <= 0 ? setStatus(item, 'falta', now) : applyMinimum(updateItem(item, { quantity: left }, now));
    changed.set(item.id, next);
    events.push(createEvent(item, 'used', { id: newId(), today: pantry.today, now }));
  }
  return { items: [...changed.values()], events, untouched };
}
