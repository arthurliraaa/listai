// Receita copiada de um site, ou escrita de uma vez: separa nome, rendimento, ingredientes e modo de
// preparo. Não há formato certo, então são pistas (títulos de seção, quantidades, verbos de cozinha) e a
// pessoa confere o resultado no formulário antes de salvar. Funções puras.
import { NAME_MAX } from './items';
import { RECIPE_NAME_MAX, SERVINGS_MAX, STEPS_MAX, parseIngredient } from './recipes';
import type { Ingredient } from './types';

export interface ImportedRecipe {
  name: string;
  servings: string;
  ingredients: Ingredient[];
  steps: string;
}

const INGREDIENTS = 'lista de ingredientes|ingredientes?|ingredients?';
const STEPS =
  'modo de preparo|modo de preparar|modo de fazer|como fazer|como preparar|passo a passo|preparo|preparação|instruções|instructions|directions|method|preparation|steps';

/** "Ingredientes", "Ingredientes (4 porções)", "Modo de preparo: misture tudo". */
function header(line: string, words: string) {
  const found = new RegExp(
    String.raw`^(?:${words})(?!\p{L})\s*(?<note>\([^)]*\)|(?:para|d[aoe]s?|for)\s[^:]{1,30})?\s*(?::\s*(?<content>.*))?$`,
    'iu',
  ).exec(line);
  return found && { note: found.groups?.note ?? '', content: found.groups?.content ?? '' };
}

// Marcadores de lista, quadradinhos, emojis e marcação de texto antes da linha.
const tidy = (line: string) =>
  line
    .replace(/\*\*|__/g, '')
    .replace(/^[\s\p{Extended_Pictographic}\uFE0F\-–•*·▢□☐◻▪●○✓✔#>]+/u, '')
    .replace(/\s+/g, ' ')
    .trim();

/** As linhas que têm o que dizer, sem marcadores e sem os botões da página. */
export const recipeLines = (text: string) =>
  text
    .split(/\r?\n/)
    .map(tidy)
    .filter((l) => /[\p{L}\d]/u.test(l) && !NOISE.test(l));

// Daqui para baixo, numa página copiada, já não é a receita.
const END =
  /^(?:nutrition(?:al)?(?: facts| information)?|informa(?:ção|ções) nutriciona(?:l|is)|tried (?:this|the) recipe.*|did you make this.*)\s*:?$/iu;

// Botões e avisos que vêm junto quando se copia a página.
const NOISE =
  /^(?:imprimir|compartilhar|salvar|avaliar|print|save|share|pin|jump to recipe|ver receita|publicidade|anúncio|advertisement|cook mode\b.*|(?:\d+x\s*)+)$/i;
const META = /^(?:dificuldade|custo|categoria|course|cuisine|calorias|calories|autor|author)(?!\p{L})/iu;
const TIME =
  /^(?:tempo|preparo|cozimento|forno|prep|cook|total|active)(?!\p{L})[^.]{0,40}?\d+\s*(?:min|h(?!\p{L})|hora|hour|hr)/iu;
const TIME_PARTS =
  /^(?:(?:tempo(?: de preparo| total)?|prep time|cook time|total time)\s*:?|\d+\s*(?:min|mins|minutos|minutes|h|horas?|hours?)\.?)$/i;
const SERVINGS =
  /^(?:(?:rendimento|rende|porç(?:ão|ões)|servings|yields?)(?!\p{L})\s*:?\s*(?<labeled>.*\d.*)|serves?\s*:?\s*(?<serves>\d.*)|(?<alone>\d+(?:\s*a\s*\d+)?\s*(?:porç(?:ão|ões)|servings|pessoas)))$/iu;
const SERVINGS_LABEL = /^(?:rendimento|rende|porç(?:ão|ões)|servings|serves|yields?)\s*:?$/i;

const QUANTITY_START =
  /^(?:\d|½|¼|¾|⅓|⅔|(?:um|uma|dois|duas|três|meio|meia|one|two|three|half)\s|an?\s+(?:pinch|dash|stick|cup|can|clove|egg|handful))/i;
const TO_TASTE = /(?:a gosto|to taste|quanto baste|q\.\s?b)\.?$/i;
const VERB =
  /^(?:\d{1,2}\s*[.)]\s+|passo \d+\s*[:.-]?\s*)?(?:misture|bata|adicione|acrescente|coloque|leve|asse|cozinhe|refogue|deixe|em uma?|numa?|pré-aqueça|preaqueça|aqueça|corte|pique|despeje|junte|unte|sirva|frite|ferva|derreta|mexa|tempere|preheat|mix|add|bake|whisk|stir|combine|pour|heat|in a|beat|cook|serve|melt|place)(?!\p{L})/iu;
// Partes da receita dentro da lista: "Massa", "Para a cobertura".
const PART =
  /^(?:massa|cobertura|recheio|calda|molho|montagem|finalização|decoração|frosting|filling|topping|sauce|dough|glaze|icing)$/i;
// Sem quantidade, estas primeiras linhas ainda são ingrediente, não o nome da receita.
const BASIC =
  /^(?:sal|azeite|óleo|água|manteiga|açúcar|pimenta|orégano|leite|farinha|canela)$|(?!\p{L})para (?:untar|polvilhar|fritar|decorar|servir)/iu;

const words = (line: string) => line.split(' ').length;
const measured = (line: string) => QUANTITY_START.test(line) || TO_TASTE.test(line);
const isStep = (line: string) =>
  VERB.test(line) ||
  (/^\d{1,2}[.)]\s+\p{Lu}/u.test(line) && words(line) > 5) ||
  (!QUANTITY_START.test(line) && (line.length > 110 || (words(line) > 8 && /[.!]$/.test(line))));
const isPart = (line: string) =>
  !measured(line) &&
  (line.endsWith(':') ||
    PART.test(line) ||
    (/^(?:para (?:o|a|os|as)|for the) /i.test(line) && words(line) <= 6));

/** "2 ovos, 1 xícara de leite, sal a gosto" numa linha só vira três. "1 cebola, picada" continua uma. */
function splitList(line: string): string[] {
  const pieces = line.split(
    /\s*;\s*|\s*,\s+(?=\d|½|¼|¾|um |uma |meio |meia )|\s*,\s+(?=[^,;]*(?<!\p{L})a gosto)/iu,
  );
  const whole = pieces.every((p) => !/^a gosto/i.test(p) && /\p{L}{2}/u.test(parseIngredient(p).name));
  return whole ? pieces : [line];
}

export function readRecipeText(text: string): ImportedRecipe {
  const lines = recipeLines(text);
  const titled = lines.some((l) => header(l, INGREDIENTS));
  const quantities = lines.some(measured);
  const ingredients: Ingredient[] = [];
  const steps: string[] = [];
  let name = '';
  let servings = '';
  let mode: 'top' | 'ingredients' | 'steps' = 'top';

  // Uma frase solta, sem quantidade nem título, não é uma lista.
  if (!titled && !quantities && lines.length < 2) return { name, servings, ingredients, steps: '' };

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]!;
    if (END.test(line) && ingredients.length) break;
    if (META.test(line) || TIME_PARTS.test(line) || (line.length <= 50 && TIME.test(line))) continue;

    const found = SERVINGS.exec(line)?.groups;
    const value = found?.labeled ?? found?.serves ?? found?.alone;
    if (value && value.length <= SERVINGS_MAX) {
      servings ||= value;
      continue;
    }
    if (SERVINGS_LABEL.test(line) && /^\d/.test(lines[i + 1] ?? '')) {
      servings ||= lines[++i]!;
      continue;
    }

    const list = header(line, INGREDIENTS);
    if (list) {
      mode = 'ingredients';
      if (/\d/.test(list.note)) servings ||= list.note.replace(/^\(|\)$|^para /gi, '');
      if (!list.content) continue;
      line = list.content;
    } else {
      const preparation = header(line, STEPS);
      if (preparation) {
        mode = 'steps';
        if (preparation.content) steps.push(preparation.content);
        continue;
      }
    }

    if (mode === 'steps') {
      steps.push(line);
      continue;
    }
    if (mode === 'top') {
      const title =
        !name &&
        (titled || quantities) &&
        line.length <= RECIPE_NAME_MAX &&
        !measured(line) &&
        !isStep(line) &&
        !isPart(line) &&
        !BASIC.test(line);
      if (title) name = line.replace(/^(?:receita|recipe)\s*:\s*/i, '');
      // Havendo o título "Ingredientes", o que vem antes dele é apresentação.
      if (title || titled) continue;
      mode = 'ingredients';
    }

    if (isStep(line)) {
      mode = 'steps';
      steps.push(line);
    } else if (!isPart(line) && (titled || measured(line) || words(line.replace(/\s*\([^)]*\)/g, '')) <= 6)) {
      for (const piece of splitList(line)) {
        const read = parseIngredient(piece);
        const short = read.name.slice(0, NAME_MAX).trim();
        if (short) ingredients.push({ ...read, name: short });
      }
    }
  }

  return {
    name,
    servings: servings.slice(0, SERVINGS_MAX),
    ingredients,
    steps: steps.join('\n').slice(0, STEPS_MAX),
  };
}
