// Feiras planejadas. A feira guarda só o que se quer fazer (receitas e itens avulsos); o que falta comprar é
// calculado aqui, na hora, a partir da despensa e dos preços. Funções puras.
import { isValidDate } from './dates';
import { NAME_MAX, stamp } from './items';
import { parsePrice } from './money';
import {
  checkRecipe,
  leftAfter,
  matchItem,
  parseIngredient,
  sameName,
  summary,
  unitPurchase,
  type Line,
  type Pantry,
} from './recipes';
import type { Ingredient, Item, Plan, PlanEntry, Recipe } from './types';

export const PLAN_NAME_MAX = 40;
/** Meia receita, uma, o dobro ou o triplo. */
export const TIMES: readonly number[] = [0.5, 1, 2, 3];
const QUANTITY_MAX = 100_000;
const LOOSE = 'Avulso';

export interface PlanInput {
  name: string;
  plannedOn?: string | null;
  /** Como a pessoa digita: "150,00". Vazio = sem limite. */
  limit?: string | null;
}

function validate({ name, plannedOn, limit }: PlanInput) {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) throw new Error('Dê um nome à feira.');
  if (clean.length > PLAN_NAME_MAX) throw new Error(`Use no máximo ${PLAN_NAME_MAX} letras no nome.`);
  if (plannedOn && !isValidDate(plannedOn)) throw new Error('Data inválida.');
  const text = limit?.trim();
  const limitCents = text ? parsePrice(text) : null;
  if (text && limitCents === null) throw new Error('Limite inválido. Use um valor como 150,00.');
  return { name: clean, plannedOn: plannedOn || null, limitCents };
}

export const createPlan = (
  input: PlanInput,
  { id, now = Date.now() }: { id: string; now?: number },
): Plan => ({
  ...validate(input),
  id,
  doneOn: null,
  purchaseId: null,
  forecastCents: null,
  deletedAt: null,
  changedAt: stamp(null, now),
});

export const updatePlan = (plan: Plan, input: PlanInput, now = Date.now()): Plan => ({
  ...plan,
  ...validate(input),
  changedAt: stamp(plan.changedAt, now),
});

const entry = (
  plan: Plan,
  fields: Pick<PlanEntry, 'kind'> & Partial<PlanEntry>,
  { id, now = Date.now() }: { id: string; now?: number },
): PlanEntry => ({
  recipeId: null,
  times: null,
  name: null,
  quantity: null,
  unit: null,
  ...fields,
  id,
  planId: plan.id,
  deletedAt: null,
  changedAt: stamp(null, now),
});

/** Uma receita aparece uma vez em cada feira: adicionar de novo só troca quantas vezes ela entra. */
export function planRecipe(
  plan: Plan,
  recipe: Recipe,
  times: number,
  entries: PlanEntry[],
  ids: { id: string; now?: number },
): PlanEntry {
  if (!TIMES.includes(times)) throw new Error('Escolha quantas vezes: meia, 1, dobro ou triplo.');
  const current = entries.find((e) => !e.deletedAt && e.planId === plan.id && e.recipeId === recipe.id);
  if (current) return { ...current, times, changedAt: stamp(current.changedAt, ids.now) };
  return entry(plan, { kind: 'recipe', recipeId: recipe.id, times }, ids);
}

/** Item avulso, escrito como numa receita: "café", "500 g de farinha". */
export function planItem(plan: Plan, text: string, ids: { id: string; now?: number }): PlanEntry {
  const { name, quantity, unit } = parseIngredient(text);
  if (!name.trim()) throw new Error('Escreva o que quer comprar.');
  if (name.length > NAME_MAX) throw new Error(`Use no máximo ${NAME_MAX} letras no item.`);
  if (quantity !== null && quantity > QUANTITY_MAX) throw new Error('Quantidade alta demais.');
  return entry(plan, { kind: 'item', name, quantity, unit }, ids);
}

// Cálculo -----------------------------------------------------------------------------------------

export interface PlanLine extends Line {
  /** Quem pede: nomes das receitas e "Avulso". */
  sources: string[];
  /** Unidades a comprar pedidas por avulsos sem quantidade. */
  units?: number;
}

/** none: sem limite; over: passou; maybe: cabe, mas há item sem preço; within: cabe. */
export type LimitState = 'none' | 'over' | 'maybe' | 'within';

export interface PlanReport {
  plan: Plan;
  lines: PlanLine[];
  buying: Line[];
  /** Linhas que a pessoa precisa conferir em casa. */
  check: number;
  /** Previsão do que tem preço conhecido. Havendo item sem preço, é o mínimo. */
  cents: number;
  unpriced: number;
  limit: LimitState;
  /** A data passou e a feira não foi concluída. */
  overdue: boolean;
  /** Receitas excluídas: não pedem nada até serem removidas da feira. */
  gone: PlanEntry[];
  /** Receitas que entraram duas vezes (duas pessoas ao mesmo tempo); as quantidades somam. */
  repeated: string[];
  /** Feiras anteriores que já usam estoque de que esta também precisa. */
  takenBy: string[];
}

/** A mais próxima primeiro; sem data, por último. */
const byDate = (a: Plan, b: Plan) =>
  (a.plannedOn ?? '9999').localeCompare(b.plannedOn ?? '9999') ||
  a.name.localeCompare(b.name, 'pt-BR') ||
  a.id.localeCompare(b.id);

/** O que as receitas e os avulsos de uma feira pedem, e quem pede cada coisa. */
function demand(entries: PlanEntry[], recipes: Map<string, Recipe>) {
  const wanted: Ingredient[] = [];
  const units = new Map<string, { name: string; count: number }>();
  const sources = new Map<string, Set<string>>();
  const times = new Map<Recipe, number>();
  const gone: PlanEntry[] = [];
  const from = (name: string, source: string) => {
    const key = sameName(name);
    sources.set(key, (sources.get(key) ?? new Set()).add(source));
  };

  for (const e of entries.filter((e) => e.kind === 'recipe')) {
    const recipe = e.recipeId ? recipes.get(e.recipeId) : undefined;
    if (!recipe) {
      gone.push(e);
      continue;
    }
    times.set(recipe, (times.get(recipe) ?? 0) + 1);
    for (const i of recipe.ingredients) {
      const quantity = i.quantity === null ? null : Math.round(i.quantity * (e.times ?? 1) * 1000) / 1000;
      wanted.push({ ...i, quantity });
      from(i.name, recipe.name);
    }
  }
  for (const e of entries.filter((e) => e.kind === 'item')) {
    const name = e.name ?? '';
    from(name, LOOSE);
    if (e.quantity !== null) {
      wanted.push({ name, quantity: e.quantity, unit: e.unit });
      continue;
    }
    const key = sameName(name);
    units.set(key, { name, count: (units.get(key)?.count ?? 0) + 1 });
  }
  const repeated = [...times].filter(([, n]) => n > 1).map(([recipe]) => recipe.name);
  return { wanted, units, sources, gone, repeated };
}

/** Avulso sem quantidade: comprar uma unidade, sem descontar o que há em casa. */
function addUnits(lines: Line[], units: Map<string, { name: string; count: number }>, pantry: Pantry) {
  const out: (Line & { units?: number })[] = [...lines];
  for (const [key, { name, count }] of units) {
    const index = out.findIndex((l) => sameName(l.name) === key);
    const line = out[index];
    // Se já vai comprar pelo que as receitas pedem, a unidade está incluída.
    if (line?.need && (line.state === 'missing' || line.state === 'short')) continue;
    const bought = {
      units: count,
      ...(line ?? {
        name,
        parts: [{ quantity: null, unit: null }],
        need: null,
        item: matchItem(pantry.items, name),
      }),
      state: 'missing' as const,
      short: null,
      reason: '',
      purchase: unitPurchase(name, count, pantry),
    };
    if (line) out[index] = bought;
    else out.push(bought);
  }
  return out;
}

/**
 * Calcula as feiras abertas, da mais próxima para a mais distante. Cada uma reserva o que usa da despensa, e
 * as seguintes enxergam só o que sobra. Feiras concluídas ou excluídas ficam de fora.
 */
export function evaluatePlans(
  plans: Plan[],
  entries: PlanEntry[],
  recipes: Recipe[],
  pantry: Pantry,
): PlanReport[] {
  const byId = new Map(recipes.filter((r) => !r.deletedAt).map((r) => [r.id, r]));
  const takers = new Map<string, Set<string>>();
  let items: Item[] = pantry.items;

  return plans
    .filter((p) => !p.deletedAt && !p.doneOn)
    .sort(byDate)
    .map((plan) => {
      const own = entries.filter((e) => !e.deletedAt && e.planId === plan.id);
      const { wanted, units, sources, gone, repeated } = demand(own, byId);
      const left = { ...pantry, items };
      const all: Recipe = {
        id: plan.id,
        name: plan.name,
        servings: null,
        steps: null,
        ingredients: wanted,
        deletedAt: null,
        changedAt: plan.changedAt,
      };
      const checked = checkRecipe(all, 1, left);
      const lines = addUnits(checked, units, left).map((line) => ({
        ...line,
        sources: [...(sources.get(sameName(line.name)) ?? [])],
      }));
      const takenBy = [...new Set(lines.flatMap((l) => [...(takers.get(l.item?.id ?? '') ?? [])]))];

      // Reserva, na despensa que as próximas feiras vão ver, o que esta usa.
      for (const line of checked) {
        if (!line.item || (line.state !== 'have' && line.state !== 'short')) continue;
        const item = items.find((i) => i.id === line.item!.id)!;
        const rest = leftAfter(line, item, left);
        // "Tem" sem quantidade (ou medida que não se compara) conta como suficiente e não reserva.
        if (rest === null) continue;
        const next: Item =
          rest > 1e-9 ? { ...item, quantity: rest } : { ...item, status: 'falta', quantity: null };
        items = items.map((i) => (i.id === item.id ? next : i));
        takers.set(item.id, (takers.get(item.id) ?? new Set()).add(plan.name));
      }

      const { buying, check, cents, unpriced } = summary(lines);
      const max = plan.limitCents;
      const limit: LimitState = max === null ? 'none' : cents > max ? 'over' : unpriced ? 'maybe' : 'within';
      const overdue = !!plan.plannedOn && plan.plannedOn < pantry.today;
      return { plan, lines, buying, check, cents, unpriced, limit, overdue, gone, repeated, takenBy };
    });
}
