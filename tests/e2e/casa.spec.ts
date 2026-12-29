// Duas pessoas compartilhando a casa, com o Supabase simulado na rede.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { createFakeSupabase } from './fake-supabase';
import { openHouse, openTab, sees, shot, watchErrors } from './helpers';

async function signUp(page: Page, email: string) {
  await page.getByRole('button', { name: 'Criar conta' }).first().click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('senha-segura');
  await page.locator('form').getByRole('button', { name: 'Criar conta' }).click();
}

test('compartilhar a casa: conta, convite, sincronização e saída', async ({ browser }) => {
  test.slow(); // duas pessoas, do cadastro à saída
  const server = createFakeSupabase();
  let anaOffline = false;
  async function person(b: Browser, offline?: () => boolean) {
    // O service worker é testado em app.spec; aqui ele atrapalharia a simulação da rede.
    const context = await b.newContext({ serviceWorkers: 'block' });
    await server.connect(context, offline);
    return context.newPage();
  }

  const ana = await person(browser, () => anaOffline);
  const anaErrors = watchErrors(ana);
  // Dados de antes do login obrigatório, guardados só no aparelho.
  await ana.goto('/');
  await ana.evaluate(() => localStorage.setItem('feira.backend', 'local'));
  await ana.goto('/lista');
  await ana.getByRole('textbox', { name: 'Adicionar à lista' }).fill('Café');
  await ana.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await ana.evaluate(() => localStorage.removeItem('feira.backend'));

  await ana.goto('/lista');
  await expect(ana).toHaveURL(/\/entrar$/);
  await ana.getByLabel('E-mail').fill('ana@teste.com');
  await ana.getByLabel('Senha').fill('errada');
  await ana.locator('form').getByRole('button', { name: 'Entrar' }).click();
  await sees(ana, 'E-mail ou senha incorretos');
  anaErrors.length = 0;

  await signUp(ana, 'ana@teste.com');
  await sees(ana, 'Criar a casa');
  await shot(ana, '20-criar-casa');
  await ana.getByLabel('Nome da casa').fill('Casa Lira');
  await ana.getByLabel('Seu nome').first().fill('Ana');
  await ana.getByRole('button', { name: 'Criar casa' }).click();
  // Volta para a tela que tinha pedido, e o Início lembra do que ficou no aparelho.
  await expect(ana).toHaveURL(/\/lista$/);
  await openTab(ana, 'Início');
  await ana.getByRole('link', { name: /Há itens guardados só neste aparelho/ }).click();
  await sees(ana, 'Levar o que estava neste aparelho?');
  await ana.getByRole('button', { name: 'Levar para a casa' }).click();
  await sees(ana, 'Enviado para a casa: 1 item');
  await sees(ana, 'Tudo sincronizado');
  expect(server.names()).toContain('Café');

  await ana.getByRole('button', { name: 'Convidar alguém' }).click();
  await sees(ana, 'ABCDEF1234');
  await shot(ana, '21-convite');
  const link = await ana.getByRole('textbox', { name: 'Link do convite' }).inputValue();
  await ana.getByRole('button', { name: 'Fechar' }).click();

  const bia = await person(browser);
  const biaErrors = watchErrors(bia);
  await bia.goto(link);
  await sees(bia, 'Você recebeu um convite');
  await expect(bia).toHaveURL(/\/entrar$/);
  await signUp(bia, 'bia@teste.com');
  await sees(bia, 'Entrar com convite');
  await expect(bia.getByLabel('Código do convite')).toHaveValue('ABCDEF1234');
  await bia.getByLabel('Seu nome').first().fill('Bia');
  await bia.getByRole('button', { name: 'Entrar na casa' }).click();
  await expect(bia.getByRole('navigation', { name: 'Principal' })).toBeVisible();
  await openTab(bia, 'Lista');
  await sees(bia, 'Café');

  await bia.getByRole('checkbox', { name: 'No carrinho: Café' }).check();
  await sees(bia, '1 de 1 no carrinho');
  await openTab(ana, 'Lista');
  await expect(async () => {
    await ana.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(ana.getByText('1 de 1 no carrinho')).toBeVisible({ timeout: 500 });
  }).toPass();

  // O preço que a Bia registra no mercado chega para a Ana, junto com o mercado.
  await openTab(bia, 'Escanear produto');
  await bia.getByLabel('Nome do mercado').fill('Mercado A');
  await bia.getByRole('button', { name: 'Salvar mercado' }).click();
  await bia.getByRole('link', { name: 'Item sem código' }).click();
  await bia.getByTestId('type-option').filter({ hasText: 'Café' }).click();
  await bia.getByLabel('Preço de cada (R$)').fill('18,90');
  await bia.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();
  await expect.poll(() => server.rows('prices').length).toBe(1);
  expect(server.rows('markets')).toHaveLength(1);
  await expect(async () => {
    await ana.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(ana.getByTestId('forecast-total')).toHaveText(/18,90/, { timeout: 500 });
  }).toPass();

  anaOffline = true;
  await ana.getByRole('textbox', { name: 'Adicionar à lista' }).fill('Leite');
  await ana.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await openTab(ana, 'Início');
  // Se a queda pega uma busca no meio, o Supabase tenta de novo por ~7 s antes de desistir.
  await expect(ana.getByText('Sem conexão').first()).toBeVisible({ timeout: 15_000 });
  expect(server.names()).not.toContain('Leite');
  await ana.reload();
  await openTab(ana, 'Lista');
  await sees(ana, 'Leite');
  anaOffline = false;
  await ana.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => server.names()).toContain('Leite');
  anaErrors.length = 0; // falhas de rede acima são esperadas

  // Uma receita salva por uma pessoa aparece para a outra, com os ingredientes.
  await ana.goto('/receitas/nova');
  await ana.getByLabel('Nome da receita').fill('Café coado');
  await ana.getByLabel('Adicionar ingrediente').fill('3 colheres de sopa de café');
  await ana.getByRole('button', { name: 'Salvar receita' }).click();
  await expect.poll(() => server.rows('recipes').length).toBe(1);
  await bia.goto('/receitas');
  await expect(async () => {
    await bia.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(bia.getByTestId('recipe-card')).toContainText('Café coado', { timeout: 500 });
  }).toPass();
  await bia.getByTestId('recipe-card').click();
  await sees(bia, '3 colheres de sopa (45 ml)');

  // Quem criou a casa libera e depois remove; os dados saem do aparelho de quem foi removido.
  await ana.goto('/');
  await openHouse(ana);
  await ana.evaluate(() => window.dispatchEvent(new Event('online')));
  await bia.goto('/casa');
  await sees(bia, 'peça permissão');
  await ana.getByRole('button', { name: 'Opções de Bia' }).click();
  const allow = ana.getByRole('checkbox', { name: 'Bia pode convidar e remover' });
  await allow.click(); // só fica marcado depois que o servidor responde
  await expect(allow).toBeChecked();
  await shot(ana, 'casa-opcoes');
  await bia.reload();
  await expect(bia.getByRole('button', { name: 'Convidar alguém' })).toBeVisible();
  await ana.getByRole('button', { name: 'Remover Bia' }).click();
  await ana.getByRole('button', { name: 'Toque de novo para remover Bia' }).click();
  await expect(ana.getByText('Bia', { exact: true })).toHaveCount(0);
  await bia.reload();
  await sees(bia, 'Criar a casa');
  const left = await bia.evaluate(() => Object.keys(localStorage));
  expect(left.filter((k) => k.startsWith('feira.casa.'))).toEqual([]);

  await bia.getByRole('button', { name: 'Sair da conta' }).click();
  await expect(bia.getByRole('link', { name: 'Já tenho conta' })).toBeVisible();
  const keys = await bia.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => k.startsWith('feira.casa.') || k === 'feira.sessao')).toEqual([]);
  await bia.goto('/lista');
  await expect(bia).toHaveURL(/\/entrar$/);

  await ana.goto('/'); // o detalhe da receita não tem a barra inferior
  await openHouse(ana);
  await ana.getByRole('button', { name: 'Sair da casa' }).click();
  await sees(ana, 'Você é a única pessoa da casa');
  await ana.getByRole('button', { name: 'Sair e apagar tudo' }).click();
  await sees(ana, 'Criar a casa');

  expect(anaErrors).toEqual([]);
  expect(biaErrors).toEqual([]);
});
