import assert from 'node:assert/strict';
import { test } from 'vitest';
import { translateIngredient } from '../../src/domain/english';
import { parseIngredient } from '../../src/domain/recipes';
import { annotateTemperatures, toCelsius } from '../../src/domain/temperature';

test('lê ingredientes em inglês: medidas americanas e nomes comuns', () => {
  const cases: [string, number | null, string | null, string][] = [
    ['2 cups all-purpose flour, sifted', 2, 'xícara', 'Farinha de trigo'],
    ['1 1/2 cups sugar', 1.5, 'xícara', 'Açúcar'],
    ['1-1/2 cups milk', 1.5, 'xícara', 'Leite'],
    ['1 and 1/2 tsp baking powder', 1.5, 'colher de chá', 'Fermento químico'],
    ['2 tbsp unsalted butter, softened', 2, 'colher de sopa', 'Manteiga'],
    ['2 Tablespoons olive oil', 2, 'colher de sopa', 'Azeite'],
    ['8 oz cream cheese', 225, 'g', 'Cream cheese'],
    ['1 lb ground beef', 455, 'g', 'Carne moída'],
    ['2 lbs potatoes', 905, 'g', 'Batata'],
    ['1 stick butter', 115, 'g', 'Manteiga'],
    ['1 stick of butter', 115, 'g', 'Manteiga'],
    ['2 sticks unsalted butter', 225, 'g', 'Manteiga'],
    ['8 fl oz milk', 235, 'ml', 'Leite'],
    ['1 pint heavy cream', 475, 'ml', 'Creme de leite fresco'],
    ['1 cup (120 g) all-purpose flour', 120, 'g', 'Farinha de trigo'],
    ['1 cup (240 ml) milk', 240, 'ml', 'Leite'],
    ['a pinch of salt', 1, 'pitada', 'Sal'],
    ['3 cloves garlic, minced', 3, 'dente', 'Alho'],
    ['2 large eggs', 2, 'un', 'Ovos'],
    ['one egg', 1, 'un', 'Ovos'],
    ['half a cup of sugar', 0.5, 'xícara', 'Açúcar'],
    ['1 can (14 oz) tomato sauce', 1, 'lata', 'Molho de tomate'],
    ['3 tomatoes', 3, 'un', 'Tomate'],
    ['1 cup rolled oats', 1, 'xícara', 'Aveia'],
    ['1 cup chocolate chips', 1, 'xícara', 'Gotas de chocolate'],
    ['200 g flour', 200, 'g', 'Farinha de trigo'],
    ['1 kg chicken breast', 1, 'kg', 'Peito de frango'],
    ['2 cups walnuts, chopped', 2, 'xícara', 'Nozes'],
    ['salt, to taste', null, null, 'Sal'],
    // Sem tradução conhecida, a medida converte e o nome fica como foi escrito.
    ['2 cups quinoa', 2, 'xícara', 'Quinoa'],
    ['Salt and pepper to taste', null, null, 'Salt and pepper'],
  ];
  for (const [line, quantity, unit, name] of cases)
    assert.deepEqual(parseIngredient(line), { name, quantity, unit }, line);
});

test('receitas em português continuam lendo como antes', () => {
  const cases: [string, number | null, string | null, string][] = [
    ['2 xícaras de farinha de trigo', 2, 'xícara', 'Farinha de trigo'],
    ['3 ovos', 3, 'un', 'Ovos'],
    ['500 g de farinha', 500, 'g', 'Farinha'],
    ['1 lata de leite condensado', 1, 'lata', 'Leite condensado'],
    ['1 sachê de fermento biológico seco (10 g)', 1, 'sachê', 'Fermento biológico seco'],
    ['Sal a gosto', null, null, 'Sal'],
    ['1 pacote de pasta de dente', 1, 'pacote', 'Pasta de dente'],
    ['1 pote de iogurte', 1, 'pote', 'Iogurte'],
  ];
  for (const [line, quantity, unit, name] of cases)
    assert.deepEqual(parseIngredient(line), { name, quantity, unit }, line);
});

test('tradução do nome: só o que está no dicionário', () => {
  assert.equal(translateIngredient('Large Eggs, beaten'), 'Ovos');
  assert.equal(translateIngredient('extra virgin olive oil'), 'Azeite');
  assert.equal(translateIngredient("Confectioners' sugar"), 'Açúcar de confeiteiro');
  assert.equal(translateIngredient('baking soda (bicarbonate)'), 'Bicarbonato de sódio');
  assert.equal(translateIngredient('farinha de trigo'), null);
  assert.equal(translateIngredient('quinoa'), null);
  assert.equal(translateIngredient(''), null);
});

test('Fahrenheit para Celsius, arredondado como no forno', () => {
  const table: [number, number][] = [
    [325, 165],
    [350, 175],
    [375, 190],
    [400, 205],
    [425, 220],
    [450, 230],
    [165, 74],
    [32, 0],
    [212, 100],
  ];
  for (const [f, c] of table) assert.equal(toCelsius(f), c, `${f}°F`);
});

test('temperaturas no modo de preparo: converte só o que é temperatura em °F', () => {
  const run = (text: string) => annotateTemperatures(text);
  assert.deepEqual(run('Bake at 350°F for 30 minutes.'), {
    text: 'Bake at 350°F (≈ 175 °C) for 30 minutes.',
    count: 1,
  });
  assert.equal(run('Preheat the oven to 400 °F.').text, 'Preheat the oven to 400 °F (≈ 205 °C).');
  assert.equal(run('Bake at 350 degrees F.').text, 'Bake at 350 degrees F (≈ 175 °C).');
  assert.equal(run('Bake at 350 degrees Fahrenheit.').text, 'Bake at 350 degrees Fahrenheit (≈ 175 °C).');
  assert.equal(run('Oven at 350F.').text, 'Oven at 350F (≈ 175 °C).');
  assert.equal(run('Bake at 350-375°F.').text, 'Bake at 350-375°F (≈ 175–190 °C).');
  assert.deepEqual(run('Heat to 350°F, then cool to 165°F.'), {
    text: 'Heat to 350°F (≈ 175 °C), then cool to 165°F (≈ 74 °C).',
    count: 2,
  });
  // O que não é temperatura em Fahrenheit fica como está.
  for (const same of [
    'Asse a 180°C por 30 minutos.',
    'Asse a 180 graus.',
    'Bake at 350 F.',
    'Use 2F for the grid.',
    'Section 3F is skipped.',
    'Bake at 350°F (175°C).',
    'Bake at 350°F (about 175 °C).',
    '',
  ]) {
    assert.deepEqual(run(same), { text: same, count: 0 }, same);
  }
});
