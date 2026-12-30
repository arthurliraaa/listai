// Feiras planejadas. A feira guarda só o que se quer fazer (receitas e itens avulsos); o que falta comprar é
// calculado aqui, na hora, a partir da despensa e dos preços. Funções puras.
import { isValidDate } from './dates';
import { NAME_MAX, alive, isOnList, remove, stamp, updateItem } from './items';
import { parsePrice } from './money';
import { livePrices } from './prices';
import {
  checkRecipe,
  dropNote,
  isNoteOf,
  joinNote,
  leftAfter,
  matchItem,
  newListItem,
  noteFor,
  noteParts,
  parseIngredient,
  sameName,
  summary,
  toBuy,
  unitPurchase,
  withNote,
  type Line,
  type Pantry,
} from './recipes';
import type { Ingredient, Item, Plan, PlanEntry, Price, Recipe } from './types';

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

export const planEntry = (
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
  return planEntry(plan, { kind: 'recipe', recipeId: recipe.id, times }, ids);
}

/** Põe a receita na feira; se duas pessoas a adicionaram, escolher a quantidade junta as duas. */
export function setPlanRecipe(
  plan: Plan,
  recipe: Recipe,
  times: number,
  entries: PlanEntry[],
  ids: { id: string; now?: number },
): PlanEntry[] {
  const made = planRecipe(plan, recipe, times, entries, ids);
  const extra = entries.filter(
    (e) => !e.deletedAt && e.planId === plan.id && e.recipeId === recipe.id && e.id !== made.id,
  );
  return [made, ...extra.map((e) => remove(e, ids.now))];
}

/** Item avulso, escrito como numa receita: "café", "500 g de farinha". */
export function planItem(plan: Plan, text: string, ids: { id: string; now?: number }): PlanEntry {
  const { name, quantity, unit } = parseIngredient(text);
  if (!name.trim()) throw new Error('Escreva o que quer comprar.');
  if (name.length > NAME_MAX) throw new Error(`Use no máximo ${NAME_MAX} letras no item.`);
  if (quantity !== null && quantity > QUANTITY_MAX) throw new Error('Quantidade alta demais.');
  return planEntry(plan, { kind: 'item', name, quantity, unit }, ids);
}

/** A anotação da lista é reconhecida pelo nome: duas feiras abertas não podem ter o mesmo. */
export function assertFreeName(plan: Plan, plans: Plan[]) {
  const same = (name: string) => sameName(name.replace(/;/g, ','));
  if (plans.some((p) => p.id !== plan.id && !p.deletedAt && !p.doneOn && same(p.name) === same(plan.name)))
    throw new Error('Já existe uma feira aberta com esse nome.');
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

// Comprar e concluir ------------------------------------------------------------------------------

/** Como a feira assina a anotação da lista (";" separa as anotações). */
const tagOf = (plan: Plan) => plan.name.replace(/;/g, ',');
const signed = (items: Item[], tag: string) =>
  alive(items).filter((i) => noteParts(i.listNote).some((part) => isNoteOf(part, tag)));

/** O que a feira quer na lista: um registro por item, com a anotação que ele deve ter. */
function wanted(report: PlanReport, items: Item[]) {
  const tag = tagOf(report.plan);
  const out = new Map<string, { item: Item | null; name: string; labels: string[] }>();
  for (const line of toBuy(report.lines)) {
    // O item da linha é uma cópia já sem o estoque reservado: o que se altera é o registro de verdade.
    const item = alive(items).find((i) => i.id === line.item?.id) ?? matchItem(items, line.name);
    const key = item?.id ?? sameName(line.name);
    const entry = out.get(key) ?? { item, name: line.name, labels: [] };
    if (line.purchase?.label) entry.labels.push(line.purchase.label);
    out.set(key, entry);
  }
  return [...out.values()].map((w) => ({ ...w, note: noteFor(tag, w.labels.join(' + ')) }));
}

/** none: nada desta feira está na lista; current: a lista bate com a feira; outdated: a feira mudou. */
export type ListState = 'none' | 'current' | 'outdated';

export function listState(report: PlanReport, items: Item[]): ListState {
  const listed = signed(items, tagOf(report.plan)).filter(isOnList);
  if (!listed.length) return 'none';
  const want = wanted(report, items);
  const complete = want.every(
    (w) => w.item && isOnList(w.item) && noteParts(w.item.listNote).includes(w.note),
  );
  const extra = listed.some((i) => !want.some((w) => w.item?.id === i.id));
  return complete && !extra ? 'current' : 'outdated';
}

/** Tira a anotação da feira. O que só estava na lista por causa dela (e não está no carrinho) sai. */
function release(item: Item, tag: string, now?: number) {
  const listNote = dropNote(item.listNote, tag);
  const leaves = !listNote && item.status === 'tem' && !item.checked;
  return updateItem(item, { listNote, ...(leaves && { onList: false }) }, now);
}

export const releasePlan = (plan: Plan, items: Item[], now?: number) =>
  signed(items, tagOf(plan)).map((item) => release(item, tagOf(plan), now));

export function renameInList(before: Plan, after: Plan, items: Item[], now?: number): Item[] {
  const from = tagOf(before);
  const to = tagOf(after);
  if (from === to) return [];
  return signed(items, from).map((item) => {
    const parts = noteParts(item.listNote).map((part) =>
      isNoteOf(part, from) ? `${to}${part.slice(from.length)}` : part,
    );
    return updateItem(item, { listNote: joinNote(parts) }, now);
  });
}

/**
 * Envia (ou atualiza) a feira na lista do dia a dia. `stale` são os itens que ela deixou de pedir.
 * A previsão é guardada aqui porque, depois da compra, o que faltava já não dá para calcular.
 */
export function sendPlan(
  report: PlanReport,
  items: Item[],
  prices: Price[],
  { newId, now }: { newId: () => string; now?: number },
): { items: Item[]; plan: Plan; stale: string[] } {
  const { plan, cents } = report;
  const tag = tagOf(plan);
  const want = wanted(report, items);
  const changed = want.map(({ item, name, note }) =>
    item
      ? updateItem(item, { onList: true, listNote: withNote(item.listNote, tag, note) }, now)
      : newListItem(name, note, newId(), now),
  );
  const stale = signed(items, tag).filter((i) => !want.some((w) => w.item?.id === i.id));
  // Se algo foi comprado desde o último envio, o que falta agora é só o resto: fica a previsão antiga.
  const bought = livePrices(prices).some((p) => p.kind === 'bought' && p.changedAt > plan.changedAt);
  return {
    items: [...changed, ...stale.map((i) => release(i, tag, now))],
    plan: {
      ...plan,
      forecastCents: bought && plan.forecastCents !== null ? plan.forecastCents : cents,
      changedAt: stamp(plan.changedAt, now),
    },
    stale: stale.map((i) => i.name),
  };
}

export const concludePlan = (
  { plan, cents }: Pick<PlanReport, 'plan' | 'cents'>,
  purchaseId: string | null,
  { today, now }: { today: string; now?: number },
): Plan => ({
  ...plan,
  doneOn: today,
  purchaseId,
  forecastCents: plan.forecastCents ?? cents,
  changedAt: stamp(plan.changedAt, now),
});

export const reopenPlan = (plan: Plan, now?: number): Plan => ({
  ...plan,
  doneOn: null,
  purchaseId: null,
  changedAt: stamp(plan.changedAt, now),
});

/** Abre outra feira com o mesmo nome, limite, receitas e itens. A data fica em branco. */
export function repeatPlan(
  done: Plan,
  plans: Plan[],
  entries: PlanEntry[],
  newId: () => string,
  now = Date.now(),
): { plan: Plan; entries: PlanEntry[] } {
  const plan: Plan = {
    ...done,
    id: newId(),
    plannedOn: null,
    doneOn: null,
    purchaseId: null,
    forecastCents: null,
    changedAt: stamp(null, now),
  };
  assertFreeName(plan, plans);
  return {
    plan,
    entries: entries
      .filter((e) => !e.deletedAt && e.planId === done.id)
      .map((e) => ({ ...e, id: newId(), planId: plan.id, changedAt: stamp(null, now) })),
  };
}
