// Tela de computador: menu lateral em todas as telas e conteúdo em colunas.
import { expect, test } from '@playwright/test';
import { inDays, onDevice, sees, shot, watchErrors } from './helpers';

test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
test.beforeEach(({ page }) => onDevice(page));

test('menu lateral, colunas e nenhuma rolagem lateral', async ({ page }) => {
  const errors = watchErrors(page);
  for (const [name, days] of [
    ['Iogurte', 1],
    ['Queijo', 2],
    ['Arroz', 90],
    ['Banana', 4],
    ['Leite', 5],
    ['Café', 60],
  ] as const) {
    await page.goto('/novo');
    await page.getByLabel('Nome').fill(name);
    await page.getByLabel('Validade (opcional)').fill(inDays(days));
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await sees(page, `${name} salvo`);
  }
  await page.goto('/lista');
  const field = page.getByRole('textbox', { name: 'Adicionar à lista' });
  await field.fill('2 kg de feijão, pão, tomate, sabão em pó, frango');
  await field.press('Enter');
  await expect(page.getByTestId('list-row')).toHaveCount(5);
  await page.getByRole('checkbox', { name: 'No carrinho: Tomate' }).check();
  await expect(page.getByTestId('list-row')).toHaveCount(4);
  // O campo de adicionar fica ao lado da lista, não em cima.
  const input = (await field.boundingBox())!;
  const row = (await page.getByTestId('list-row').first().boundingBox())!;
  expect(row.x).toBeGreaterThan(input.x + input.width);
  await shot(page, 'pc-lista');

  const menu = page.getByRole('navigation', { name: 'Principal' });
  await menu.getByRole('link', { name: 'Despensa' }).click();
  const tops = await page
    .getByTestId('tile')
    .evaluateAll((tiles) => tiles.map((t) => Math.round(t.getBoundingClientRect().top)));
  expect(tops.filter((top) => top === tops[0]).length).toBeGreaterThanOrEqual(4);
  await shot(page, 'pc-despensa');
  await page.getByRole('button', { name: 'Mudar a situação de Arroz' }).click();
  const sheet = (await page.getByRole('dialog').boundingBox())!;
  expect(sheet.y + sheet.height).toBeLessThan(780);
  await shot(page, 'pc-painel');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Arroz' }).click();
  await expect(menu).toBeVisible();
  await shot(page, 'pc-item');

  for (const width of [1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [
      '/',
      '/despensa',
      '/lista',
      '/lista/feiras',
      '/mercado',
      '/carrinho',
      '/precos',
      '/gastos',
      '/desperdicio',
      '/receitas',
      '/receitas/nova',
      '/casa',
      '/novo',
    ]) {
      await page.goto(path);
      await page.locator('main').waitFor();
      await expect(menu).toHaveCount(1);
      const wide = await page.evaluate(() =>
        [...document.querySelectorAll('#root > div, main')].some((e) => e.scrollWidth > e.clientWidth + 1),
      );
      expect(wide, `rolagem lateral em ${path} com ${width}`).toBe(false);
      if (width === 1280) await shot(page, `pc${path.replaceAll('/', '-')}`);
    }
  }

  // Ao estreitar a janela, volta a barra de baixo.
  await page.setViewportSize({ width: 700, height: 800 });
  await page.goto('/');
  await expect(menu).toHaveCount(1);
  expect((await menu.boundingBox())!.y).toBeGreaterThan(600);
  expect(errors).toEqual([]);
});
