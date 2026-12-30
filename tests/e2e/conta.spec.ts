// Criar conta em projetos com configurações diferentes de confirmação de e-mail.
import { expect, test, type Page } from '@playwright/test';
import { createFakeSupabase, type SignupMode } from './fake-supabase';
import { sees, shot, watchErrors, withSecurityPolicy } from './helpers';

async function open(browser: import('@playwright/test').Browser, mode: SignupMode) {
  const server = createFakeSupabase(mode);
  // O service worker é testado em app.spec; aqui ele atrapalharia a simulação da rede.
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await server.connect(context);
  const page = await context.newPage();
  await page.goto('/entrar?modo=criar');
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
  await expect(page.getByRole('listitem').filter({ hasText: 'maiúscula' })).toContainText('falta');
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
  await page.goto('/entrar?modo=criar');
  await create(page, 'senha-antiga');
  await sees(page, 'Criar a casa');
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await page.getByRole('link', { name: 'Já tenho conta' }).click();

  await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Enviar link' }).click();
  await sees(page, 'Escreva um e-mail válido');
  await sheet.getByLabel('E-mail').fill('ana@teste.com');
  await sheet.getByRole('button', { name: 'Enviar link' }).click();
  await sees(page, 'enviamos um link');
  await page.getByRole('button', { name: 'Entendi' }).click();
  // Pedir de novo em seguida: avisa quanto falta, sem gastar outro envio.
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
  await sheet.getByLabel('E-mail').fill('ana@teste.com');
  await sheet.getByRole('button', { name: 'Enviar link' }).click();
  await sees(page, 'segundos para pedir outro');

  await page.goto(server.recoveryLink('ana@teste.com'));
  await page.getByLabel('Nova senha', { exact: true }).fill('curta');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await sees(page, 'pelo menos 8 caracteres');
  await page.getByLabel('Nova senha', { exact: true }).fill('senha-nova-1');
  await page.getByLabel('Repita a nova senha').fill('senha-nova-2');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await sees(page, 'As duas senhas não são iguais');
  await page.getByLabel('Repita a nova senha').fill('senha-nova-1');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await sees(page, 'Senha trocada');
  expect(server.password('ana@teste.com')).toBe('senha-nova-1');
  expect(errors).toEqual([]);
});

test('link de senha vencido: explica e deixa pedir outro', async ({ browser }) => {
  const page = await open(browser, 'session');
  await page.goto('/casa/nova-senha');
  await sees(page, 'Este link venceu');
  await expect(page.getByRole('button', { name: 'Esqueci minha senha' })).toBeVisible();
});

test('e-mail ainda não confirmado: deixa pedir o link de novo', async ({ browser }) => {
  const server = createFakeSupabase('confirm');
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await server.connect(context);
  const page = await context.newPage();
  await page.goto('/entrar?modo=criar');
  await create(page, 'senha-segura');
  await page.getByRole('button', { name: 'Entendi' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem('feira.links')); // como se o minuto já tivesse passado
  await page.getByLabel('Senha').fill('senha-segura');
  await page.locator('form').getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Reenviar o link de confirmação' }).click();
  await sees(page, 'Enviamos um link para ana@teste.com');
  expect(server.resent).toEqual(['ana@teste.com']);
});

test('e-mail com erro de digitação: pergunta antes de criar a conta', async ({ browser }) => {
  const page = await open(browser, 'session');
  await page.getByLabel('E-mail').fill('ana@gmaill.com');
  await page.getByLabel('Senha').fill('senha-segura');
  await page.locator('form').getByRole('button', { name: 'Criar conta' }).click();
  await sees(page, 'Confira o e-mail');
  await page.getByRole('button', { name: 'Usar ana@gmail.com' }).click();
  await expect(page.getByLabel('E-mail')).toHaveValue('ana@gmail.com');
  await page.locator('form').getByRole('button', { name: 'Criar conta' }).click();
  await sees(page, 'Criar a casa');
});

test('Google desligado no servidor: o botão não aparece', async ({ browser }) => {
  const page = await open(browser, 'session');
  await expect(page.getByLabel('E-mail')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: 'Continuar com o Google' })).toHaveCount(0);
});

test('entrar com o Google, com a política de segurança da publicação', async ({ browser, baseURL }) => {
  const server = createFakeSupabase('session', true);
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await withSecurityPolicy(context, baseURL!);
  await server.connect(context);
  await server.answerGoogle(context, 'ana@teste.com');
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/entrar?modo=criar');
  await expect(page.getByRole('button', { name: 'Continuar com o Google' })).toBeVisible();
  await page.getByLabel('Senha').fill('Senha');
  await shot(page, 'login-google', true);
  await page.getByRole('button', { name: 'Continuar com o Google' }).click();
  await sees(page, 'Você entrou como ana@teste.com');
  expect(page.url()).not.toContain('access_token');
  expect(errors).toEqual([]);
});

test('cancelar no Google: volta para o login com uma explicação', async ({ browser }) => {
  const server = createFakeSupabase('session', true);
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await server.connect(context);
  await server.answerGoogle(context, null);
  const page = await context.newPage();
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Continuar com o Google' }).click();
  await sees(page, 'Não foi possível entrar com o Google');
  await expect(page.getByRole('button', { name: 'Continuar com o Google' })).toBeEnabled();
});

test('privacidade: abre sem entrar na conta', async ({ browser }) => {
  const page = await open(browser, 'session');
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacidade' }).click();
  await sees(page, 'O que guardamos');
  await shot(page, 'privacidade');
  await page.getByRole('link', { name: 'Voltar ao início' }).click();
  await sees(page, 'Comece pela sua despensa');
});

test('envio de e-mail fora do ar: explica em português', async ({ browser }) => {
  const page = await open(browser, 'session');
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('E-mail').fill('sem-envio@teste.com');
  await sheet.getByRole('button', { name: 'Enviar link' }).click();
  await sees(page, 'Não conseguimos enviar o e-mail agora');
});
