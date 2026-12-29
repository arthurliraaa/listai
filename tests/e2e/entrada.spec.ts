// Apresentação, login obrigatório, painel de uso, cópia dos dados e exclusão da conta.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createFakeSupabase } from './fake-supabase';
import { enter, openHouse, openTab, sees, shot, watchErrors } from './helpers';

test.use({ serviceWorkers: 'block' });

test('sem entrar, só a apresentação e a conta abrem', async ({ page, context }) => {
  await createFakeSupabase().connect(context);
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('A feira da casa');
  await shot(page, 'entrada-celular');
  for (const [width, height] of [
    [320, 640],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(wide, `rolagem lateral em ${width}`).toBe(false);
    await shot(page, `entrada-${width}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });

  for (const path of ['/despensa', '/lista', '/casa', '/admin', '/carrinho']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Voltar à apresentação' }).click();
  await page.getByRole('link', { name: 'Criar conta', exact: true }).click();
  await expect(page.locator('form').getByRole('button', { name: 'Criar conta' })).toBeVisible();
  await shot(page, 'entrada-conta');
  expect(errors).toEqual([]);
});

test('depois de entrar, abre a tela que a pessoa tinha pedido e continua dentro', async ({
  page,
  context,
}) => {
  await createFakeSupabase().connect(context);
  const errors = watchErrors(page);
  await enter(page);
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await openTab(page, 'Lista');
  await page.goto('/entrar');
  await expect(page).toHaveURL(/\/$/);
  expect(errors).toEqual([]);
});

test('painel de uso: só para quem administra, com o que foi usado', async ({ page, context }) => {
  const server = createFakeSupabase();
  await server.connect(context);
  await enter(page);
  await openTab(page, 'Lista');
  const field = page.getByRole('textbox', { name: 'Adicionar à lista' });
  await field.fill('Banana');
  await field.press('Enter');
  await field.fill('Arroz');
  await field.press('Enter');
  await openHouse(page);
  await expect(page.getByRole('link', { name: 'Uso do Listaí' })).toHaveCount(0);
  await page.goto('/admin');
  await sees(page, 'Não foi possível abrir');

  server.makeAdmin('ana@teste.com');
  await page.goto('/casa');
  await page.getByRole('link', { name: 'Uso do Listaí' }).click();
  await sees(page, 'O que mais fazem');
  await expect(page.getByTestId('tool').filter({ hasText: 'Adicionou item' })).toContainText('2× · 1 pessoa');
  await expect(page.getByTestId('tool').filter({ hasText: 'Lista de compras' })).toContainText('1 pessoa');
  expect(new Set(server.usage()).has('Banana')).toBe(false);
  await shot(page, 'painel');
  await page.getByRole('button', { name: '90 dias' }).click();
  await sees(page, 'Telas mais abertas');
});

test('baixar os dados e excluir a conta', async ({ page, context }) => {
  const server = createFakeSupabase();
  await server.connect(context);
  const errors = watchErrors(page);
  await enter(page);
  await openTab(page, 'Lista');
  const field = page.getByRole('textbox', { name: 'Adicionar à lista' });
  await field.fill('Banana');
  await field.press('Enter');
  await openHouse(page);
  await shot(page, 'casa-dados');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar uma cópia dos dados' }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/^listai-\d{4}-\d\d-\d\d\.json$/);
  expect(readFileSync(await file.path(), 'utf8')).toContain('Banana');

  await page.getByRole('button', { name: 'Excluir minha conta' }).click();
  await sees(page, 'Você é a única pessoa em "Casa Teste"');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  expect(server.hasUser('ana@teste.com')).toBe(true);
  await page.getByRole('button', { name: 'Excluir minha conta' }).click();
  await page.getByRole('button', { name: 'Excluir para sempre' }).click();
  await expect(page.getByRole('link', { name: 'Já tenho conta' })).toBeVisible();
  expect(server.hasUser('ana@teste.com')).toBe(false);
  const left = await page.evaluate(() => JSON.stringify(localStorage));
  expect(left).not.toContain('Banana');
  expect(errors).toEqual([]);
});
