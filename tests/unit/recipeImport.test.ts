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
