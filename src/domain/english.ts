// Receitas em inglês: medidas americanas viram as do app e os ingredientes mais comuns ganham o nome em português.
import { normalize } from './catalog';
import type { RecipeUnit } from './units';

export interface Measure {
  quantity: number;
  unit: RecipeUnit;
}

// Receita não é balança de laboratório: arredonda de 5 em 5 g ou ml.
const nearest5 = (value: number) => Math.max(5, Math.round(value / 5) * 5);
const grams = (value: number): Measure => ({ quantity: nearest5(value), unit: 'g' });
const milliliters = (value: number): Measure => ({ quantity: nearest5(value), unit: 'ml' });
const keep =
  (unit: RecipeUnit) =>
  (quantity: number): Measure => ({ quantity, unit });

/**
 * [expressão da medida, conversão, é uma medida de peso ou volume]. A xícara americana (236,6 ml) é tratada como a
 * do app (240 ml), a diferença é de 1,4%. Pinch, can, clove etc. só trocam de nome.
 */
export const ENGLISH_UNITS: [string, (quantity: number) => Measure, boolean][] = [
  [String.raw`(?:fl\.?\s*oz|fluid\s+ounces?|on[çc]as?\s+fluidas?)`, (q) => milliliters(q * 29.5735), true],
  // Como o navegador traduz a página: "libras", "onças", "bastão de manteiga", "contagem".
  [String.raw`on[çc]as?`, (q) => grams(q * 28.3495), true],
  [String.raw`libras?`, (q) => grams(q * 453.592), true],
  [String.raw`(?:bast(?:ão|ões)|tabletes?)(?=\s+de\s+manteiga)`, (q) => grams(q * 113.4), true],
  [String.raw`contage(?:m|ns)`, keep('un'), false],
  [String.raw`(?:tbsp|tbs|tbl|tablespoons?)`, keep('colher de sopa'), true],
  [String.raw`(?:tsp|teaspoons?)`, keep('colher de chá'), true],
  [String.raw`cups?`, keep('xícara'), true],
  [String.raw`(?:oz|ounces?)`, (q) => grams(q * 28.3495), true],
  [String.raw`(?:lbs?|pounds?)`, (q) => grams(q * 453.592), true],
  [String.raw`(?:pints?|pt)`, (q) => milliliters(q * 473.176), true],
  [String.raw`(?:quarts?|qt)`, (q) => milliliters(q * 946.353), true],
  [String.raw`(?:gallons?|gal)`, (q) => milliliters(q * 3785.41), true],
  [String.raw`sticks?`, (q) => grams(q * 113.4), true],
  [String.raw`(?:pinch(?:es)?|dash(?:es)?)`, keep('pitada'), false],
  // "1 count egg": alguns sites escrevem "unidade" por extenso.
  [String.raw`counts?`, keep('un'), false],
  [String.raw`cloves?`, keep('dente'), false],
  [String.raw`cans?`, keep('lata'), false],
  [String.raw`(?:packages?|pkgs?|packets?)`, keep('pacote'), false],
  [String.raw`jars?`, keep('pote'), false],
  [String.raw`bottles?`, keep('garrafa'), false],
];

// Palavras que descrevem o preparo ou o tamanho e não mudam qual ingrediente comprar.
const DESCRIPTORS = new Set([
  'large', 'medium', 'small', 'fresh', 'freshly', 'ripe', 'chopped', 'minced', 'diced', 'sliced', 'grated',
  'shredded', 'crushed', 'melted', 'softened', 'unsalted', 'salted', 'sifted', 'packed', 'finely', 'roughly',
  'coarsely', 'room', 'temperature', 'cold', 'warm', 'hot', 'lukewarm', 'optional', 'plain', 'whole', 'boneless',
  'skinless', 'raw', 'extra', 'virgin', 'granulated', 'ground', 'pure', 'good', 'quality',
]); // prettier-ignore

// Chaves no singular, sem acento e sem pontuação. Inclui só o que tem tradução segura para o mercado brasileiro.
const DICTIONARY: Record<string, string> = {
  'flour': 'Farinha de trigo',
  'all purpose flour': 'Farinha de trigo',
  'plain flour': 'Farinha de trigo',
  'bread flour': 'Farinha de trigo',
  'cake flour': 'Farinha de trigo',
  'wheat flour': 'Farinha de trigo',
  'whole wheat flour': 'Farinha de trigo integral',
  'corn flour': 'Fubá',
  'cornmeal': 'Fubá',
  'cornstarch': 'Amido de milho',
  'corn starch': 'Amido de milho',
  'sugar': 'Açúcar',
  'white sugar': 'Açúcar',
  'brown sugar': 'Açúcar mascavo',
  'turbinado sugar': 'Açúcar demerara',
  'demerara sugar': 'Açúcar demerara',
  'powdered sugar': 'Açúcar de confeiteiro',
  'confectioner sugar': 'Açúcar de confeiteiro',
  'icing sugar': 'Açúcar de confeiteiro',
  'salt': 'Sal',
  'butter': 'Manteiga',
  'margarine': 'Margarina',
  'egg': 'Ovos',
  'egg yolk': 'Gema de ovo',
  'egg white': 'Clara de ovo',
  'milk': 'Leite',
  'whole milk': 'Leite',
  'buttermilk': 'Leitelho',
  'condensed milk': 'Leite condensado',
  'sweetened condensed milk': 'Leite condensado',
  'evaporated milk': 'Leite evaporado',
  'heavy cream': 'Creme de leite fresco',
  'whipping cream': 'Creme de leite fresco',
  'sour cream': 'Creme azedo',
  'cream cheese': 'Cream cheese',
  'yogurt': 'Iogurte',
  'cheese': 'Queijo',
  'parmesan': 'Queijo parmesão',
  'parmesan cheese': 'Queijo parmesão',
  'mozzarella': 'Queijo mussarela',
  'mozzarella cheese': 'Queijo mussarela',
  'water': 'Água',
  'oil': 'Óleo',
  'vegetable oil': 'Óleo',
  'canola oil': 'Óleo',
  'olive oil': 'Azeite',
  'vinegar': 'Vinagre',
  'honey': 'Mel',
  'baking powder': 'Fermento químico',
  'baking soda': 'Bicarbonato de sódio',
  'yeast': 'Fermento biológico seco',
  'dry yeast': 'Fermento biológico seco',
  'active dry yeast': 'Fermento biológico seco',
  'instant yeast': 'Fermento biológico seco',
  'vanilla': 'Essência de baunilha',
  'vanilla extract': 'Essência de baunilha',
  'cocoa': 'Cacau em pó',
  'cocoa powder': 'Cacau em pó',
  'chocolate': 'Chocolate',
  'chocolate chip': 'Gotas de chocolate',
  'cinnamon': 'Canela em pó',
  'cinnamon stick': 'Canela em pau',
  'nutmeg': 'Noz-moscada',
  'ground ginger': 'Gengibre em pó',
  'allspice': 'Pimenta-da-jamaica',
  'ground clove': 'Cravo em pó',
  'cumin': 'Cominho',
  'paprika': 'Páprica',
  'turmeric': 'Cúrcuma',
  'oregano': 'Orégano',
  'basil': 'Manjericão',
  'thyme': 'Tomilho',
  'rosemary': 'Alecrim',
  'bay leaf': 'Louro',
  'pie crust': 'Massa de torta',
  'pie dough': 'Massa de torta',
  'double pie crust': 'Massa de torta dupla',
  'apple cider': 'Suco de maçã',
  'apple juice': 'Suco de maçã',
  'apple cider vinegar': 'Vinagre de maçã',
  'lemon juice': 'Suco de limão',
  'lime juice': 'Suco de limão',
  'orange juice': 'Suco de laranja',
  'lemon zest': 'Raspas de limão',
  'orange zest': 'Raspas de laranja',
  'soy sauce': 'Molho shoyu',
  'chicken broth': 'Caldo de galinha',
  'beef broth': 'Caldo de carne',
  'vegetable broth': 'Caldo de legumes',
  'pecan': 'Noz-pecã',
  'oat': 'Aveia',
  'rolled oat': 'Aveia',
  'walnut': 'Nozes',
  'almond': 'Amêndoas',
  'peanut': 'Amendoim',
  'raisin': 'Uvas-passas',
  'shredded coconut': 'Coco ralado',
  'coconut': 'Coco ralado',
  'onion': 'Cebola',
  'garlic': 'Alho',
  'tomato': 'Tomate',
  'tomato sauce': 'Molho de tomate',
  'tomato paste': 'Extrato de tomate',
  'potato': 'Batata',
  'sweet potato': 'Batata-doce',
  'carrot': 'Cenoura',
  'bell pepper': 'Pimentão',
  'broccoli': 'Brócolis',
  'spinach': 'Espinafre',
  'corn': 'Milho',
  'pea': 'Ervilha',
  'pumpkin': 'Abóbora',
  'parsley': 'Salsinha',
  'cilantro': 'Coentro',
  'green onion': 'Cebolinha',
  'scallion': 'Cebolinha',
  'ginger': 'Gengibre',
  'pepper': 'Pimenta-do-reino',
  'black pepper': 'Pimenta-do-reino',
  'lemon': 'Limão',
  'lime': 'Limão',
  'orange': 'Laranja',
  'banana': 'Banana',
  'apple': 'Maçã',
  'strawberry': 'Morango',
  'rice': 'Arroz',
  'white rice': 'Arroz',
  'bean': 'Feijão',
  'black bean': 'Feijão preto',
  'pasta': 'Macarrão',
  'spaghetti': 'Macarrão espaguete',
  'bread crumb': 'Farinha de rosca',
  'breadcrumb': 'Farinha de rosca',
  'chicken': 'Frango',
  'chicken breast': 'Peito de frango',
  'ground beef': 'Carne moída',
  'beef': 'Carne bovina',
  'pork': 'Carne suína',
  'bacon': 'Bacon',
  'ham': 'Presunto',
  'sausage': 'Linguiça',
  'ketchup': 'Ketchup',
  'mayonnaise': 'Maionese',
  'mustard': 'Mostarda',
}; // prettier-ignore

const singular = (word: string) => {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
};

/** "large eggs, beaten" vira "Ovos"; null quando o nome não está no dicionário (fica como foi escrito). */
export function translateIngredient(name: string): string | null {
  const text = name.split(',')[0]!.replace(/\([^()]*\)/g, ' ');
  const words = normalize(text).split(' ').filter(Boolean).map(singular);
  if (!words.length) return null;
  const whole = DICTIONARY[words.join(' ')];
  if (whole) return whole;
  const core = words.filter((w) => !DESCRIPTORS.has(w));
  return (core.length && DICTIONARY[core.join(' ')]) || null;
}
