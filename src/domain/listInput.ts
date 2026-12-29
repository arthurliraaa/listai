// Vários itens de uma vez na lista: digitados com vírgula ou colados de uma conversa.
import { guess, normalize } from './catalog';
import { NAME_MAX, createItem, findByName, isOnList, updateItem } from './items';
import { parseIngredient } from './recipes';
import { SECTOR_NAMES } from './sectors';
import type { Item } from './types';
import { formatMeasure } from './units';

export interface ListEntry {
  name: string;
  /** Quanto comprar ("2 kg"); null quando não foi dito. */
  note: string | null;
}

export const LIST_TEXT_MAX = 4000;
const ENTRIES_MAX = 80;
const TITLES = new Set(['lista de compras', ...Object.values(SECTOR_NAMES).map(normalize)]);

/** Tira o que não é item: autor da mensagem, marcador, numeração e caixinha. */
const bare = (line: string) =>
  line
    .replace(/^\s*\[\d[^\]]*\]\s*[^:]{1,60}:\s*/, '')
    .replace(/^\s*\d{1,2}\/\d{1,2}(?:\/\d{2,4})?,?\s+\d{1,2}:\d{2}\s*-\s*[^:]{1,60}:\s*/, '')
    .replace(/^[\s\p{Extended_Pictographic}\uFE0F\-–—•*·▪◦]+(?=\S)/u, '')
    .replace(/^\[[ xX]?\]\s*|^[☐☑✓✔]\s*/, '')
    .replace(/^\d{1,2}[.)]\s+/, '')
    .trim();

const MEASURE = String.raw`(\d+(?:[.,]\d+)?)\s*(kg|quilos?|g|gramas?|ml|l|litros?|un|unidades?|pacotes?|caixas?|latas?|potes?|garrafas?|rolos?|x)`;
const AT_END = new RegExp(`^(.*\\S)\\s+\\(?${MEASURE}\\.?\\)?$`, 'i');

function entry(text: string): ListEntry | null {
  const start = text.replace(/^(\d+)\s*x\s+/i, '$1 ');
  const read = parseIngredient(start);
  if (read.quantity !== null && read.name)
    return { name: read.name, note: formatMeasure(read.quantity, read.unit) };
  const end = AT_END.exec(start);
  if (end) {
    const moved = parseIngredient(`${end[2]} ${/^x$/i.test(end[3]!) ? 'un' : end[3]} de ${end[1]}`);
    if (moved.quantity !== null && moved.name)
      return { name: moved.name, note: formatMeasure(moved.quantity, moved.unit) };
  }
  const clean = text.replace(/\s+/g, ' ').trim();
  const name = clean.charAt(0).toLocaleUpperCase('pt-BR') + clean.slice(1);
  return /[\p{L}]/u.test(name) ? { name, note: null } : null;
}

/** "2 kg de arroz, leite, pão" vira três itens. Vírgula entre números é decimal. */
export function parseList(text: string): ListEntry[] {
  const seen = new Set<string>();
  const list: ListEntry[] = [];
  for (const raw of text.slice(0, LIST_TEXT_MAX).split(/\r?\n/)) {
    const line = bare(raw);
    if (!line || /:$/.test(line) || TITLES.has(normalize(line))) continue;
    for (const piece of line.split(/;|,(?!\d)/)) {
      const found = piece.trim() ? entry(piece.trim()) : null;
      const key = normalize(found?.name);
      if (!found || !key || seen.has(key) || found.name.length > NAME_MAX) continue;
      seen.add(key);
      list.push(found);
    }
  }
  return list.slice(0, ENTRIES_MAX);
}

/** Cria o que não existe e põe na lista o que já existe. Devolve só os itens que mudaram. */
export function addEntries(
  items: Item[],
  entries: ListEntry[],
  { newId, now }: { newId: () => string; now?: number },
): { items: Item[]; already: string[] } {
  const changed: Item[] = [];
  const already: string[] = [];
  for (const { name, note } of entries) {
    const existing = findByName(items, name);
    if (existing && isOnList(existing)) {
      if (note && note !== existing.listNote) changed.push(updateItem(existing, { listNote: note }, now));
      else already.push(existing.name);
      continue;
    }
    if (existing) {
      changed.push(updateItem(existing, { onList: true, checked: false, listNote: note }, now));
      continue;
    }
    const hint = guess(name);
    const made = createItem(
      { name, ...(hint && { sector: hint.sector, location: hint.location }), status: 'falta' },
      { id: newId(), now },
    );
    changed.push(note ? updateItem(made, { listNote: note }, now) : made);
  }
  return { items: changed, already };
}
