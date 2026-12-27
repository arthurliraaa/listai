// Gastos: o total do mês vem das compras finalizadas; os preços que mudaram levam ao histórico.
import { expect, test, type Page } from '@playwright/test';
import { inDays, shot, watchErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('feira.backend', 'local'));
});

/** Anota um preço de um item num dia. */
async function note(page: Page, item: string, price: string, date: string) {
  await page.goto('/anotar');
  await page.getByRole('searchbox', { name: 'Buscar ou digitar o item' }).fill(item);
  // Na primeira vez o item é registrado; depois ele já aparece na busca.
  await page
    .getByRole('button', { name: `Registrar "${item}"` })
    .or(page.getByRole('button', { name: new RegExp(`^${item} R\\$`) }))
    .click();
  await page.getByLabel('Preço de cada (R$)').fill(price);
  await page.getByLabel('Data').fill(date);
  await page.getByRole('button', { name: /Salvar preço em/ }).click();
  await expect(page).toHaveURL(/\/precos\?tipo=/);
}

test('gasto do mês, compras, mês anterior vazio e preço que mudou', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/gastos');
  await expect(page.getByText('Nenhuma compra nestes meses')).toBeVisible();

  await page.goto('/mercado/sem-codigo');
  await page.getByLabel('Nome do mercado').fill('Mercado A');
  await page.getByRole('button', { name: 'Salvar mercado' }).click();
  await page.getByLabel('Buscar ou digitar o item').fill('Arroz');
  await page.getByRole('button', { name: 'Registrar "Arroz"' }).click();
  await page.getByLabel('Preço de cada (R$)').fill('27,90');
  await page.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();
  await page.goto('/carrinho');
  await page.getByRole('button', { name: 'Finalizar compra e guardar em casa' }).click();
  await expect(page.getByText('Carrinho vazio')).toBeVisible();

  await note(page, 'Café', '10,00', inDays(-20));
  await note(page, 'Café', '15,00', inDays(-1));

  await page.goto('/');
  await page.getByRole('link', { name: /Gastos em/ }).click();
  const monthTotal = page.getByTestId('month-total');
  await expect(monthTotal).toContainText('R$ 27,90');
  await expect(page.getByTestId('purchase')).toContainText('Mercado A');
  await expect(page.getByTestId('price-change')).toContainText('Café');
  await expect(page.getByTestId('price-change')).toContainText('50,0%');
  await shot(page, 'gastos');

  const months = page.getByRole('group', { name: 'Gasto por mês' }).getByRole('button');
  await expect(months).toHaveCount(6);
  await months.nth(4).click();
  await expect(monthTotal).toContainText('R$ 0,00');
  await expect(page.getByText('Nenhuma compra neste mês.')).toBeVisible();

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 700 });
  await months.nth(5).click();
  await shot(page, 'gastos-escuro-320');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.getByTestId('price-change').getByRole('link').click();
  await expect(page).toHaveURL(/\/precos\?tipo=Caf/);
  expect(errors).toEqual([]);
});
