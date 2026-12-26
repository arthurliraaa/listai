import assert from 'node:assert/strict';
import { test } from 'vitest';
import { readRecipeText } from '../../src/domain/recipeImport';

const read = (...lines: string[]) => readRecipeText(lines.join('\n'));
const names = (r: ReturnType<typeof read>) => r.ingredients.map((i) => i.name);

test('receita de site: separa nome, rendimento, ingredientes em partes e preparo', () => {
  const r = read(
    'Bolo de cenoura',
    '',
    'Rendimento: 12 porções',
    'Tempo de preparo: 40 min',
    '',
    'INGREDIENTES',
    'Massa:',
    '3 cenouras médias',
    '4 ovos',
    '1 xícara (chá) de óleo',
    '2 xícaras de farinha de trigo',
    'Cobertura',
    '- 1 colher (sopa) de manteiga',
    '• Açúcar para polvilhar',
    '',
    'Modo de preparo',
    '1. Bata no liquidificador as cenouras, os ovos e o óleo.',
    '2. Asse por 40 minutos.',
  );
  assert.equal(r.name, 'Bolo de cenoura');
  assert.equal(r.servings, '12 porções');
  assert.deepEqual(names(r), [
    'Cenouras médias',
    'Ovos',
    'Óleo',
    'Farinha de trigo',
    'Manteiga',
    'Açúcar para polvilhar',
  ]);
  assert.equal(r.steps, '1. Bata no liquidificador as cenouras, os ovos e o óleo.\n2. Asse por 40 minutos.');
});

test('sem títulos de seção: descobre onde começam os ingredientes e o preparo', () => {
  const r = read(
    'Panqueca de domingo',
    'Essa receita é da minha avó e nunca dá errado aqui em casa',
    '1 ovo',
    '1 xícara de leite',
    '1 xícara de farinha de trigo',
    'sal a gosto',
    'Bata tudo no liquidificador.',
    'Frite em uma frigideira untada com 1 fio de óleo.',
  );
  assert.equal(r.name, 'Panqueca de domingo');
  assert.deepEqual(names(r), ['Ovo', 'Leite', 'Farinha de trigo', 'Sal']);
  assert.equal(r.steps, 'Bata tudo no liquidificador.\nFrite em uma frigideira untada com 1 fio de óleo.');
});

test('site em inglês: quadradinhos, partes e rendimento', () => {
  const r = read(
    'Chocolate Chip Cookies',
    'Prep Time 15 mins',
    'Servings: 24 cookies',
    'Ingredients',
    '1x2x3x',
    '▢ 1 cup unsalted butter, softened',
    '▢ 2 large eggs',
    'For the topping:',
    '▢ flaky sea salt',
    'Instructions',
    'Preheat the oven to 350°F.',
    'Serve with 2 scoops of ice cream.',
  );
  assert.equal(r.name, 'Chocolate Chip Cookies');
  assert.equal(r.servings, '24 cookies');
  assert.equal(r.ingredients.length, 3);
  assert.deepEqual(r.ingredients[0], { name: 'Manteiga', quantity: 1, unit: 'xícara' });
  assert.equal(r.steps, 'Preheat the oven to 350°F.\nServe with 2 scoops of ice cream.');
});

test('tudo em poucas linhas: ingredientes separados por vírgula', () => {
  const r = read(
    'Ingredientes: 2 ovos, 1 xícara de leite, 1,5 xícara de farinha, sal a gosto',
    'Modo de preparo: Misture tudo.',
  );
  assert.equal(r.name, '');
  assert.deepEqual(names(r), ['Ovos', 'Leite', 'Farinha', 'Sal']);
  assert.equal(r.ingredients[2]!.quantity, 1.5);
  assert.equal(r.steps, 'Misture tudo.');
});

test('vírgula que só descreve o ingrediente não vira outro item', () => {
  const r = read('1 lata de leite condensado, 395 g', '1 cebola, picada');
  assert.equal(r.ingredients.length, 2);
});

test('só a lista, com o rendimento no título da seção', () => {
  assert.equal(read('2 ovos', '1 xícara de leite').name, '');
  const r = read('Ingredientes (4 porções)', '2 ovos');
  assert.equal(r.servings, '4 porções');
  assert.deepEqual(names(r), ['Ovos']);
});

test('texto que não é receita não inventa ingredientes; nomes enormes são cortados', () => {
  assert.deepEqual(read('Oi, tudo bem?').ingredients, []);
  assert.deepEqual(read('').ingredients, []);
  const r = read(`2 xícaras de ${'farinha '.repeat(30)}`);
  assert.ok(r.ingredients[0]!.name.length <= 60);
});

// Lista copiada de um site americano (torta de maçã), exatamente como vem.
const APPLE_PIE = [
  '1x',
  '2x',
  '3x',
  '▢1 double pie crust',
  '▢2.25 lbs. apples, peeled and cored (a mixture of tart and sweet - I like to do Granny Smith & Honeycrisp)',
  '▢⅓ cup brown sugar',
  '▢3 tablespoons all-purpose flour',
  '▢1 ½ teaspoons cinnamon',
  '▢¾ teaspoon salt',
  '▢½ teaspoon ground nutmeg',
  '▢¼ teaspoon ground ginger',
  '▢¼ teaspoon allspice',
  '▢2 tablespoons apple cider (optional)',
  '▢1 tablespoon lemon juice',
  '▢1 count egg (for an egg wash)',
  '▢1 tablespoon water (for an egg wash)',
  '▢turbinado sugar (optional - for crust)',
];
const APPLE_PIE_READ = [
  '1 un Massa de torta dupla',
  '1020 g Maçã',
  '0.333 xícara Açúcar mascavo',
  '3 colher de sopa Farinha de trigo',
  '1.5 colher de chá Canela em pó',
  '0.75 colher de chá Sal',
  '0.5 colher de chá Noz-moscada',
  '0.25 colher de chá Gengibre em pó',
  '0.25 colher de chá Pimenta-da-jamaica',
  '2 colher de sopa Suco de maçã',
  '1 colher de sopa Suco de limão',
  '1 un Ovos',
  '1 colher de sopa Água',
  'Açúcar demerara',
];
const full = (r: ReturnType<typeof read>) =>
  r.ingredients.map((i) => [i.quantity, i.unit, i.name].filter((v) => v !== null).join(' '));

test('lista de site americano: todos os itens certos e em português', () => {
  assert.deepEqual(full(read(...APPLE_PIE)), APPLE_PIE_READ);
});

test('página inteira do site: equipamentos, avisos e tabela nutricional ficam de fora', () => {
  const r = read(
    'Classic Apple Pie',
    'Print Recipe',
    'Prep Time 20 minutes mins',
    'Resting Time 1 hour hr',
    'Servings 8',
    'Calories 310 kcal',
    'Equipment',
    "▢Chef's Knife",
    '▢9.5" Pie Dish',
    'Ingredients',
    ...APPLE_PIE,
    'Cook Mode Prevent your screen from going dark',
    'Instructions',
    'Apple Pie',
    'Slice the apples.',
    'Bake at 425℉ for 20 minutes.',
    'Nutrition',
    'Serving: 1slice | Calories: 310kcal',
    'Tried this recipe yet?',
  );
  assert.equal(r.name, 'Classic Apple Pie');
  assert.equal(r.servings, '8');
  assert.deepEqual(full(r), APPLE_PIE_READ);
  assert.equal(r.steps, 'Apple Pie\nSlice the apples.\nBake at 425℉ for 20 minutes.');
});

test('só a lista: observação longa entre parênteses não faz o item sumir', () => {
  const r = read('2 eggs', 'turbinado sugar (optional - for the top of the crust)');
  assert.equal(r.ingredients.length, 2);
});

// A mesma torta depois de usar o "Traduzir" do navegador do celular.
test('receita traduzida pelo navegador: libras, onças e observações de preparo', () => {
  const r = read(
    '▢2,25 libras de maçãs, descascadas e sem caroço (uma mistura de azedas e doces)',
    '▢8 onças de queijo cremoso, amolecido',
    '▢4 onças fluidas de leite',
    '▢1 bastão de manteiga, derretida',
    '▢1 contagem de ovo (para pincelar)',
    '▢1 colher de sopa de água (para pincelar o ovo)',
    '▢2 colheres de sopa de cidra de maçã (opcional)',
    '▢Açúcar turbinado (opcional - para a crosta)',
    '▢2 xícaras de queijo (parmesão)',
  );
  assert.deepEqual(full(r), [
    '1020 g Maçãs',
    '225 g Queijo cremoso',
    '120 ml Leite',
    '115 g Manteiga',
    '1 un Ovo',
    '1 colher de sopa Água',
    '2 colher de sopa Cidra de maçã',
    'Açúcar turbinado',
    '2 xícara Queijo',
  ]);
});
