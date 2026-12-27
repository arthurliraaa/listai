// Criar conta em projetos com configurações diferentes de confirmação de e-mail.
import { expect, test, type Page } from '@playwright/test';
import { createFakeSupabase, type SignupMode } from './fake-supabase';
import { openHouse, sees, watchErrors } from './helpers';

async function open(browser: import('@playwright/test').Browser, mode: SignupMode) {
  const server = createFakeSupabase(mode);
  // O service worker é testado em app.spec; aqui ele atrapalharia a simulação da rede.
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await server.connect(context);
  const page = await context.newPage();
  await page.goto('/');
  await openHouse(page);
  await page.getByRole('button', { name: 'Criar conta' }).first().click();
  return page;
}
async function create(page: Page, password: string) {
  await page.getByLabel('E-mail').fill('ana@teste.com');
  await page.getByLabel('Senha').fill(password);
  await page.locator('form').getByRole('button', { name: 'Criar conta' }).click();
}

test('senha fraca: explica o que falta, e a dica já aparece antes de enviar', async ({ browser }) => {
  const page = await open(browser, 'session');
  const errors = watchErrors(page);
  await sees(page, 'Mínimo de 8 caracteres, com letra minúscula, letra maiúscula, número e símbolo');
  await create(page, 'senha-fraca');
  await sees(page, 'Senha fraca. Use 8 ou mais caracteres');
  await create(page, 'curta');
  await sees(page, 'pelo menos 8 caracteres');
  expect(errors.filter((e) => !e.includes('422'))).toEqual([]);
});

test('projeto que deixa entrar sem confirmar o e-mail: o cadastro já entra', async ({ browser }) => {
  const page = await open(browser, 'unverified');
  await create(page, 'senha-segura');
  await sees(page, 'Criar a casa');
  await expect(page.getByText('Enviamos um link')).toHaveCount(0);
});

test('projeto que exige confirmar o e-mail: avisa e volta para "Entrar"', async ({ browser }) => {
  const page = await open(browser, 'confirm');
  await create(page, 'senha-segura');
  await sees(page, 'Enviamos um link para ana@teste.com');
  await expect(page.getByRole('button', { name: 'Entrar', exact: true }).first()).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('esqueci a senha: pede o link, abre o link e troca a senha', async ({ browser }) => {
  const server = createFakeSupabase('session');
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await server.connect(context);
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/');
  await openHouse(page);
  await page.getByRole('button', { name: 'Criar conta' }).first().click();
  await create(page, 'senha-antiga');
  await sees(page, 'Criar a casa');
  await page.getByRole('button', { name: 'Sair da conta' }).click();

  await page.getByRole('button', { name: 'Esqueci a senha' }).click();
  await sees(page, 'Escreva seu e-mail');
  await page.getByLabel('E-mail').fill('ana@teste.com');
  await page.getByRole('button', { name: 'Esqueci a senha' }).click();
  await sees(page, 'enviamos um link');

  await page.goto(server.recoveryLink('ana@teste.com'));
  await page.getByLabel('Nova senha').fill('curta');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await sees(page, 'pelo menos 8 caracteres');
  await page.getByLabel('Nova senha').fill('senha-nova-1');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await sees(page, 'Senha trocada');
  expect(server.password('ana@teste.com')).toBe('senha-nova-1');
  expect(errors).toEqual([]);
});

test('link de senha vencido: explica e deixa pedir outro', async ({ browser }) => {
  const page = await open(browser, 'session');
  await page.goto('/casa/nova-senha');
  await sees(page, 'Este link venceu');
  await expect(page.getByRole('button', { name: 'Esqueci a senha' })).toBeVisible();
});
