// Receitas: cadastro rápido, conferência com a despensa, envio para a lista e baixa ao preparar.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { inDays, openTab, sees, shot, watchErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('feira.backend', 'local'));
});

async function addItem(
  page: Page,
  name: string,
  fields: { quantity?: string; unit?: string; expires?: string } = {},
) {
  await page.goto('/novo');
  await page.getByLabel('Nome').fill(name);
  if (fields.quantity) await page.getByLabel('Quantidade').fill(fields.quantity);
  if (fields.unit) await page.getByLabel('Unidade').selectOption(fields.unit);
  if (fields.expires) await page.getByLabel('Validade (opcional)').fill(fields.expires);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page).toHaveURL(/\/despensa/);
}

const paste = (field: Locator, text: string) =>
  field.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData('text', value);
    element.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);

const ingredient = (page: Page, name: string) => page.getByTestId('ingredient').filter({ hasText: name });

test('salvar uma receita, ver o que falta, mandar para a lista e preparar', async ({ page }) => {
  const errors = watchErrors(page);
  await addItem(page, 'Farinha de trigo', { quantity: '200', unit: 'g' });
  await addItem(page, 'Açúcar');
  await addItem(page, 'Ovo', { quantity: '6', unit: 'un' });

  await openTab(page, 'Receitas');
  await sees(page, 'Nenhuma receita ainda');
  await page.getByRole('link', { name: 'Adicionar receita' }).click();
  await page.getByRole('button', { name: 'Salvar receita' }).click();
  await sees(page, 'Dê um nome à receita');
  await page.getByLabel('Nome da receita').fill('Pão caseiro');
  await page.getByLabel('Rende (opcional)').fill('2 pães');

  const quick = page.getByLabel('Adicionar ingrediente');
  await quick.fill('500 g de farinha de trigo');
  await quick.press('Enter');
  await expect(quick).toHaveValue('');
  await expect(page.getByLabel('Ingrediente 1', { exact: true })).toHaveValue('Farinha de trigo');
  await expect(page.getByLabel('Medida do ingrediente 1')).toHaveValue('g');
  await paste(
    quick,
    '1 colher de sopa de açúcar\n2 ovos\n1 sachê de fermento biológico seco (10 g)\nsal a gosto\n300 ml de água',
  );
  await expect(page.getByTestId('ingredient-row')).toHaveCount(6);
  await page.getByLabel('Quantidade do ingrediente 3').fill('muito');
  await page.getByRole('button', { name: 'Salvar receita' }).click();
  await sees(page, 'Quantidade inválida');
  await page.getByLabel('Quantidade do ingrediente 3').fill('2');
  await page.getByLabel('Modo de preparo (opcional)').fill('Misture tudo.\nDeixe crescer.');
  await shot(page, '40-editor');
  await page.getByRole('button', { name: 'Salvar receita' }).click();

  await expect(ingredient(page, 'Farinha de trigo')).toContainText('Faltam 300 g');
  await expect(ingredient(page, 'Farinha de trigo')).toContainText('pede 500 g · em casa 200 g');
  await expect(ingredient(page, 'Açúcar')).toContainText('1 colher de sopa (15 ml, cerca de 11 g)');
  await expect(ingredient(page, 'Açúcar')).toContainText('Tem');
  await expect(ingredient(page, 'Ovos')).toContainText('Tem');
  await expect(ingredient(page, 'Fermento')).toContainText('Falta');
  await expect(ingredient(page, 'Água')).toContainText('Não controla');
  await sees(page, 'Misture tudo.');
  await shot(page, '41-receita');

  // Com o dobro da receita, pede o dobro.
  await page.getByRole('button', { name: 'Dobro' }).click();
  await expect(ingredient(page, 'Farinha de trigo')).toContainText('Faltam 800 g');
  await page.getByRole('button', { name: '1 receita' }).click();

  await page.getByRole('button', { name: 'Adicionar o que falta à lista' }).click();
  await sees(page, '3 itens entraram na lista de compras');
  await page.getByRole('link', { name: 'Já está na lista. Ver a lista' }).click();
  await expect(page.getByTestId('list-row')).toHaveCount(3);
  await sees(page, 'Pão caseiro: 300 g');
  await shot(page, '42-lista-receita');

  // Compra tudo: a receita passa a ter o que precisa e a anotação some.
  for (const name of ['Farinha de trigo', 'Fermento biológico seco', 'Sal'])
    await page.getByRole('checkbox', { name: `No carrinho: ${name}` }).check();
  await page.getByRole('button', { name: 'Finalizar compra (3)' }).click();
  await sees(page, 'Nada para comprar');

  await openTab(page, 'Receitas');
  await expect(page.getByTestId('recipe-card')).toContainText('Tem tudo');
  await shot(page, '43-receitas');
  const search = page.getByRole('searchbox', { name: 'Buscar receita ou ingrediente' });
  await search.fill('acucar');
  await expect(page.getByTestId('recipe-card')).toHaveCount(1);
  await search.fill('chocolate');
  await sees(page, 'Nada encontrado');
  await search.fill('');

  await page.getByTestId('recipe-card').click();
  await expect(page.getByText('Você tem tudo em casa.')).toBeVisible();
  await page.getByRole('button', { name: 'Fiz a receita' }).click();
  await sees(page, 'Descontado da despensa');
  await expect(ingredient(page, 'Ovos')).toContainText('em casa 4 un');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(ingredient(page, 'Ovos')).toContainText('em casa 6 un');

  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Remover ingrediente 6' }).click();
  await page.getByRole('button', { name: 'Salvar receita' }).click();
  await expect(page.getByTestId('ingredient')).toHaveCount(5);
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Excluir receita' }).click();
  await page.getByRole('button', { name: 'Toque de novo para excluir' }).click();
  await sees(page, 'Nenhuma receita ainda');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('recipe-card')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('o que está para vencer sugere uma receita, nos dois temas e em tela estreita', async ({ page }) => {
  const errors = watchErrors(page);
  await addItem(page, 'Tomate', { quantity: '6', unit: 'un', expires: inDays(2) });
  await page.goto('/receitas/nova');
  await page.getByLabel('Nome da receita').fill('Molho caseiro de tomate com nome bem comprido para a tela');
  await page.getByLabel('Adicionar ingrediente').fill('6 tomates');
  // O que ficou digitado no campo entra na receita ao salvar.
  await page.getByRole('button', { name: 'Salvar receita' }).click();
  await expect(ingredient(page, 'Tomates')).toContainText('Tem');
  const path = new URL(page.url()).pathname;

  await page.goto('/receitas');
  await expect(page.getByTestId('recipe-suggestion')).toContainText('Tomate: vence em 2 dias');
  await page.goto('/');
  await page.getByRole('link', { name: /Molho caseiro.*aproveita: tomate/ }).click();
  await expect(page).toHaveURL(/\/comer$/);
  await page.getByRole('link', { name: /Molho caseiro/ }).click();
  await expect(page).toHaveURL(new RegExp(path));

  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const [route, name] of [
    ['/', '44-inicio-escuro'],
    ['/receitas', '45-receitas-escuro'],
    [path, '46-receita-escuro'],
    [`${path}/editar`, '47-editor-escuro'],
  ] as const) {
    await page.goto(route);
    await page.locator('main').waitFor();
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll('#root > div, main')].some((e) => e.scrollWidth > e.clientWidth + 1),
    );
    expect(wide, `rolagem lateral em ${route}`).toBe(false);
    await shot(page, name);
  }
  await page.goto('/receitas/nao-existe');
  await sees(page, 'Receita não encontrada');
  expect(errors).toEqual([]);
});

test('receita em inglês: medidas e nomes viram os do app, e o forno mostra °C', async ({ page }) => {
  const errors = watchErrors(page);
  await addItem(page, 'Farinha de trigo', { quantity: '300', unit: 'g' });
  await addItem(page, 'Ovo', { quantity: '6', unit: 'un' });

  await page.goto('/receitas/nova');
  await page.getByLabel('Nome da receita').fill('Banana bread');
  await paste(
    page.getByLabel('Adicionar ingrediente'),
    '2 cups all-purpose flour, sifted\n1 tsp baking soda\n8 oz unsalted butter, softened\n2 large eggs\na pinch of salt\n1 cup (240 ml) milk\nSalt and pepper to taste',
  );
  await expect(page.getByTestId('ingredient-row')).toHaveCount(7);
  await expect(page.getByLabel('Ingrediente 1', { exact: true })).toHaveValue('Farinha de trigo');
  await expect(page.getByLabel('Medida do ingrediente 1')).toHaveValue('xícara');
  await expect(page.getByLabel('Quantidade do ingrediente 1')).toHaveValue('2');
  await expect(page.getByLabel('Ingrediente 3', { exact: true })).toHaveValue('Manteiga');
  await expect(page.getByLabel('Quantidade do ingrediente 3')).toHaveValue('225');
  await expect(page.getByLabel('Medida do ingrediente 3')).toHaveValue('g');
  await expect(page.getByLabel('Ingrediente 4', { exact: true })).toHaveValue('Ovos');
  await expect(page.getByLabel('Medida do ingrediente 5')).toHaveValue('pitada');
  await expect(page.getByLabel('Medida do ingrediente 6')).toHaveValue('ml');
  await page
    .getByLabel('Modo de preparo (opcional)')
    .fill('Preheat the oven to 350°F.\nBake at 350-375°F for 60 minutes.\nAsse a 180°C.');
  await shot(page, '48-receita-em-ingles');
  await page.getByRole('button', { name: 'Salvar receita' }).click();

  // Já reconhece o que há na despensa (nomes traduzidos) e converte as temperaturas só na exibição.
  await expect(ingredient(page, 'Farinha de trigo')).toContainText('pede 2 xícaras');
  await expect(ingredient(page, 'Ovos')).toContainText('Tem');
  await sees(page, 'Preheat the oven to 350°F (≈ 175 °C).');
  await sees(page, 'Bake at 350-375°F (≈ 175–190 °C) for 60 minutes.');
  // Temperatura que já está em Celsius não ganha nada.
  const preparo = page.locator('p.whitespace-pre-line');
  await expect(preparo).toContainText('Asse a 180°C.');
  expect(await preparo.innerText()).not.toMatch(/180\s*°C\.?\s*\(≈/);
  await sees(page, 'Temperaturas em °F ganham o valor aproximado em °C');
  await shot(page, '49-receita-em-ingles-detalhe');

  // O texto salvo continua o que foi digitado.
  await page.getByRole('link', { name: 'Editar' }).click();
  await expect(page.getByLabel('Modo de preparo (opcional)')).toHaveValue(/^Preheat the oven to 350°F\.\n/);
  expect(errors).toEqual([]);
});

test('colar a receita inteira preenche nome, rendimento, ingredientes e preparo', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/receitas/nova');
  await page.getByRole('button', { name: 'Colar receita copiada' }).click();
  const text = page.getByLabel('Texto da receita');
  await text.fill('Oi, tudo bem?');
  await page.getByRole('button', { name: 'Separar ingredientes' }).click();
  await sees(page, 'Não encontrei ingredientes nesse texto');
  await text.fill(
    'Bolo de cenoura\n\nRendimento: 12 porções\n\nIngredientes\nMassa:\n3 cenouras médias\n4 ovos\n1 xícara (chá) de óleo\nCobertura:\n1 colher (sopa) de manteiga\n\nModo de preparo\nBata tudo no liquidificador.\nAsse por 40 minutos.',
  );
  await shot(page, '49-colar-receita');
  await page.getByRole('button', { name: 'Separar ingredientes' }).click();

  await sees(page, '4 ingredientes encontrados');
  await expect(page.getByLabel('Nome da receita')).toHaveValue('Bolo de cenoura');
  await expect(page.getByLabel('Rende (opcional)')).toHaveValue('12 porções');
  await expect(page.getByTestId('ingredient-row')).toHaveCount(4);
  await expect(page.getByLabel('Ingrediente 3', { exact: true })).toHaveValue('Óleo');
  await expect(page.getByLabel('Medida do ingrediente 3')).toHaveValue('xícara');
  await expect(page.getByLabel('Modo de preparo (opcional)')).toHaveValue(
    'Bata tudo no liquidificador.\nAsse por 40 minutos.',
  );
  await shot(page, '50-receita-preenchida');
  await page.getByRole('button', { name: 'Salvar receita' }).click();
  await expect(ingredient(page, 'Cenouras médias')).toBeVisible();
  expect(errors).toEqual([]);
});

test('colar a lista de um site no campo de ingrediente ignora botões e quadradinhos', async ({ page }) => {
  await page.goto('/receitas/nova');
  await paste(page.getByLabel('Adicionar ingrediente'), '1x\n2x\n3x\n▢⅓ cup brown sugar\n▢1 count egg');
  await expect(page.getByTestId('ingredient-row')).toHaveCount(2);
  await expect(page.getByLabel('Ingrediente 1', { exact: true })).toHaveValue('Açúcar mascavo');
  await expect(page.getByLabel('Ingrediente 2', { exact: true })).toHaveValue('Ovos');
});
