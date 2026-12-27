// Sugere setor, lugar da casa e ilustração a partir do nome digitado, para o cadastro ficar rápido.
import type { LocationId, SectorId } from './sectors';

export type ArtName =
  | 'tomate'
  | 'banana'
  | 'leite'
  | 'pao'
  | 'iogurte'
  | 'molho'
  | 'oleo'
  | 'saco'
  | 'arroz'
  | 'feijao'
  | 'farinha'
  | 'cafe'
  | 'acucar'
  | 'macarrao'
  | 'detergente'
  | 'cebola'
  | 'cenoura'
  | 'ovo'
  | 'folha'
  | 'pote';

export interface Hint {
  sector: SectorId;
  location: LocationId;
  art: ArtName;
}

export function normalize(text: string | null | undefined): string {
  return (text ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// [palavras, setor, lugar, ilustração]
const RULES: [string, SectorId, LocationId, ArtName][] = [
  ['banana|bananas', 'hortifruti', 'fruteira', 'banana'],
  ['tomate', 'hortifruti', 'fruteira', 'tomate'],
  ['cebola|alho', 'hortifruti', 'fruteira', 'cebola'],
  ['cenoura', 'hortifruti', 'geladeira', 'cenoura'],
  [
    'maca|mamao|laranja|manga|abacaxi|melancia|melao|uva|limao|limoes|goiaba|maracuja|batata|macaxeira|inhame|jerimum|abobora',
    'hortifruti',
    'fruteira',
    'folha',
  ],
  [
    'alface|coentro|cebolinha|cheiro verde|couve|pimentao|pimentoes|pepino|beterraba|chuchu|repolho|brocolis|morango|abacate',
    'hortifruti',
    'geladeira',
    'folha',
  ],
  [
    'carne|carne moida|frango|peixe|linguica|bife|costela|file|camarao|carne de sol|charque',
    'acougue',
    'freezer',
    'pote',
  ],
  ['leite', 'frios', 'geladeira', 'leite'],
  ['iogurte|coalhada', 'frios', 'geladeira', 'iogurte'],
  ['queijo|presunto|mortadela|manteiga|margarina|requeijao|nata|salsicha', 'frios', 'geladeira', 'pote'],
  ['ovo|ovos', 'frios', 'geladeira', 'ovo'],
  ['pao|paes|torrada|bolo|bisnaga', 'padaria', 'armario', 'pao'],
  ['sorvete|polpa|lasanha|pizza|nuggets|hamburguer|pao de queijo', 'congelados', 'freezer', 'pote'],
  ['arroz', 'mercearia', 'armario', 'arroz'],
  ['feijao|feijoes|lentilha', 'mercearia', 'armario', 'feijao'],
  ['farinha|fuba|trigo|amido|maisena', 'mercearia', 'armario', 'farinha'],
  ['macarrao', 'mercearia', 'armario', 'macarrao'],
  ['acucar', 'mercearia', 'armario', 'acucar'],
  ['flocao|cuscuz|goma|tapioca|aveia|fermento|milho', 'mercearia', 'armario', 'saco'],
  ['rapadura|farofa', 'mercearia', 'armario', 'saco'],
  [
    'creme de leite|leite condensado|milho verde|ervilha|sardinha|atum|conserva|azeitona',
    'mercearia',
    'armario',
    'pote',
  ],
  ['oleo|azeite|vinagre', 'molhos', 'armario', 'oleo'],
  ['molho|extrato|ketchup|maionese|mostarda', 'molhos', 'armario', 'molho'],
  ['sal|tempero|colorau|corante|pimenta|cominho|oregano|caldo', 'molhos', 'armario', 'pote'],
  ['cafe', 'matinais', 'armario', 'cafe'],
  ['cha|achocolatado|cereal|granola|leite em po', 'matinais', 'armario', 'saco'],
  ['biscoito|bolacha|chocolate|doce|doce de leite|gelatina|mel|geleia|goiabada', 'doces', 'armario', 'pote'],
  ['agua|suco|refrigerante|cerveja|vinho|agua de coco', 'bebidas', 'armario', 'oleo'],
  ['detergente|amaciante|desinfetante|agua sanitaria|limpador|alcool', 'limpeza', 'area', 'detergente'],
  ['sabao|sabao em po|esponja|bucha|palha de aco|vassoura|pano', 'limpeza', 'area', 'detergente'],
  [
    'shampoo|xampu|condicionador|sabonete|creme dental|pasta de dente|escova de dente|desodorante|papel higienico|absorvente',
    'higiene',
    'banheiro',
    'detergente',
  ],
  ['fralda|lenco umedecido|mamadeira', 'bebe', 'banheiro', 'pote'],
  ['racao|areia de gato|petisco', 'pet', 'area', 'saco'],
  [
    'pilha|lampada|guardanapo|papel toalha|saco de lixo|fosforo|papel aluminio|vela',
    'utilidades',
    'armario',
    'pote',
  ],
];

const KEYWORDS = RULES.flatMap(([words, sector, location, art]) =>
  words.split('|').map((word) => ({
    word,
    hint: { sector, location, art } satisfies Hint,
    re: new RegExp(`(?:^| )${word}(?:s|es)?(?= |$)`),
  })),
);

/** Vale a palavra que aparece primeiro ("molho de tomate" é molho); no empate, a expressão mais longa. */
export function guess(name: string): Hint | null {
  const text = normalize(name);
  let best: { at: number; word: string; hint: Hint } | null = null;
  for (const { word, hint, re } of KEYWORDS) {
    const found = re.exec(text);
    if (!found) continue;
    const at = found.index;
    if (!best || at < best.at || (at === best.at && word.length > best.word.length))
      best = { at, word, hint };
  }
  return best?.hint ?? null;
}

const SECTOR_ART: Partial<Record<SectorId, ArtName>> = {
  hortifruti: 'folha',
  padaria: 'pao',
  mercearia: 'saco',
  matinais: 'saco',
  molhos: 'molho',
  bebidas: 'oleo',
  limpeza: 'detergente',
  higiene: 'detergente',
};

export function artFor(item: { name: string; sector: SectorId }): ArtName {
  return guess(item.name)?.art ?? SECTOR_ART[item.sector] ?? 'pote';
}
