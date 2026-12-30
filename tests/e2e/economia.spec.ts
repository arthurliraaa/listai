// Economia e rotina: onde comprar, limite do mês, setores, preço bom, desperdício em reais, mínimo,
// ordem dos setores, o que tem pra comer, cardápio e quem fez o quê.
import { expect, test, type Page } from '@playwright/test';
import { withSampleHouse } from './casa-exemplo';
import { createFakeSupabase } from './fake-supabase';
import { enter, openHouse, openTab, sees, watchErrors } from './helpers';

const fits = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

test('onde comprar: compara os mercados e a escolha muda a previsão', async ({ page }) => {
  const errors = watchErrors(page);
  await withSampleHouse(page);
  await page.goto('/lista');
  const compare = page.getByRole('region', { name: 'Onde comprar esta lista' });
  const rows = page.getByTestId('market-total');
  await expect(rows).toHaveCount(0);
  await compare.getByRole('button', { name: 'Atacadão sai R$ 25,60 mais barato' }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Atacadão');
  await expect(rows.first()).toContainText('Mais barato');
  await expect(rows.first()).toContainText('Falta 1 preço aqui');
  await rows.first().click();
  await expect(rows).toHaveCount(0);
  await compare.getByRole('button', { name: 'Atacadão é o mais barato para esta lista' }).click();
  await expect(rows.first()).toContainText('Escolhido');
  await page.setViewportSize({ width: 320, height: 700 });
  await fits(page);
  expect(errors).toEqual([]);
});

test('limite do mês, gasto por setor e aviso da lista', async ({ page }) => {
  await withSampleHouse(page);
  await page.goto('/gastos');
  await page.getByRole('button', { name: /limite de gasto/ }).click();
  await page.getByLabel('Limite de gasto do mês (R$)').fill('abc');
  await page.getByRole('button', { name: 'Salvar limite' }).click();
  await expect(page.getByRole('alert')).toContainText('Limite inválido');
  await page.getByLabel('Limite de gasto do mês (R$)').fill('300');
  await page.getByRole('button', { name: 'Salvar limite' }).click();
  const card = page.getByRole('region', { name: 'Limite do mês' });
  // 119,70 + 57,80 + 71,88 + 13,98 + 11,96 = 275,32
  await expect(card).toContainText('Restam R$ 24,68');
  await expect(card).toContainText('passa R$');
  await expect(page.getByTestId('sector-spending').first()).toContainText('Açougue e peixaria');
  await page.setViewportSize({ width: 320, height: 700 });
  await fits(page);
  await page.goto('/');
  await sees(page, 'R$ 275,32 de R$ 300,00');
});

test('preço bom e preço acima do normal ao anotar', async ({ page }) => {
  await withSampleHouse(page);
  await page.goto('/mercado/sem-codigo');
  await page.getByLabel('Buscar ou digitar o item').fill('Café');
  await page.getByRole('button', { name: /^Café/ }).click();
  await page.getByLabel('Preço de cada (R$)').fill('14,90');
  await expect(page.getByTestId('verdict')).toContainText('Menor preço dos últimos 6 meses');
  await page.getByLabel('Preço de cada (R$)').fill('24,90');
  await expect(page.getByTestId('verdict')).toContainText('acima do normal');
});

test('desperdício em reais, com a quantidade que havia', async ({ page }) => {
  await withSampleHouse(page);
  await page.goto('/item/iogurte');
  await page.getByRole('button', { name: 'Estragou' }).click();
  await page.goto('/desperdicio');
  // 4,50 do registro antigo (uma unidade) mais 3 × 4,50 de agora.
  await sees(page, 'Cerca de R$ 18,00');
});

test('quantidade mínima põe o item na lista ao usar', async ({ page }) => {
  await withSampleHouse(page);
  await page.goto('/editar/leite');
  await page.getByText('Repor sozinho (opcional)').click();
  await page.getByLabel('Quanto ter sempre em casa').fill('2');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await sees(page, 'Ter sempre no mínimo');
  await page.getByRole('button', { name: 'Usei 1 caixa' }).click();
  await sees(page, 'Abaixo do mínimo: Leite entrou na lista.');
  await page.goto('/lista');
  await expect(page.getByTestId('list-row').filter({ hasText: 'Leite' })).toContainText(
    'ter sempre 2 caixas',
  );
});

test('a lista segue a ordem dos setores do mercado', async ({ page }) => {
  await withSampleHouse(page);
  await page.goto('/mercados');
  await page
    .getByTestId('market-row')
    .filter({ hasText: 'Mercado Bom' })
    .getByRole('button', { name: 'Setores' })
    .click();
  await page.getByRole('button', { name: 'Limpeza' }).click();
  await page.getByRole('button', { name: 'Matinais' }).click();
  await expect(page.getByRole('button', { name: '2. Matinais' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/lista');
  await expect(page.getByTestId('list-row').first()).toContainText('Detergente');
  await expect(page.getByTestId('list-row').nth(1)).toContainText('Café');
});

test('o que tem pra comer: começa pelo que vence e manda o que falta para a lista', async ({ page }) => {
  const errors = watchErrors(page);
  await withSampleHouse(page);
  await page.goto('/');
  await page.getByRole('link', { name: /O que tem pra comer/ }).click();
  const now = page.getByRole('region', { name: 'Dá para fazer agora' });
  await expect(now.getByTestId('dish').first()).toContainText('Vitamina de banana');
  await expect(now.getByTestId('dish').first()).toContainText('Usa banana: vence amanhã');
  const pancake = page.getByTestId('dish').filter({ hasText: 'Panqueca da vó' });
  await expect(pancake).toContainText('Falta: farinha de trigo');
  await pancake.getByRole('button', { name: 'Pôr na lista' }).click();
  await expect(pancake.getByRole('button', { name: 'Já está na lista' })).toBeDisabled();
  // Uma ideia feita hoje fica guardada nas receitas e no cardápio.
  await now.getByTestId('dish').first().getByRole('button', { name: 'Fazer hoje' }).click();
  await page.setViewportSize({ width: 320, height: 700 });
  await fits(page);
  await page.goto('/lista');
  await expect(page.getByTestId('list-row').filter({ hasText: 'Farinha de trigo' })).toContainText(
    'Panqueca da vó',
  );
  await page.goto('/cardapio');
  await expect(page.getByTestId('menu-day').first()).toContainText('Vitamina de banana');
  expect(errors).toEqual([]);
});

test('cardápio vira feira, e mudar o cardápio atualiza a mesma feira', async ({ page }) => {
  await withSampleHouse(page);
  await page.goto('/cardapio');
  const days = page.getByTestId('menu-day');
  await expect(days).toHaveCount(7);
  const pick = async (day: number, name: string) => {
    await days
      .nth(day)
      .getByRole('button', { name: /Escolher receita/ })
      .click();
    await days
      .nth(day)
      .getByRole('button', { name: new RegExp(`^${name}`) })
      .click();
  };
  await pick(0, 'Panqueca da vó');
  await pick(2, 'Panqueca da vó');
  await page.getByRole('button', { name: 'Gerar a feira deste cardápio' }).click();
  await expect(page).toHaveURL(/\/lista\/feiras\//);
  await sees(page, 'Panqueca da vó');
  await sees(page, 'Farinha de trigo');
  await page.goto('/cardapio');
  await pick(1, 'Macarrão à bolonhesa');
  await page.getByRole('button', { name: 'Atualizar a feira deste cardápio' }).click();
  await sees(page, 'Macarrão à bolonhesa');
  await page.goto('/lista/feiras');
  await expect(page.getByTestId('plan-card')).toHaveCount(1);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/cardapio');
  await fits(page);
});

test('duas pessoas: aparece quem pediu e quem pegou', async ({ browser }) => {
  const server = createFakeSupabase();
  const open = async () => {
    const context = await browser.newContext({ locale: 'pt-BR', viewport: { width: 390, height: 844 } });
    await server.connect(context);
    return context.newPage();
  };
  const ana = await open();
  await enter(ana);
  await openHouse(ana);
  await ana
    .getByRole('button', { name: /Convidar|convite/i })
    .first()
    .click();
  await sees(ana, 'ABCDEF1234');

  const bia = await open();
  await bia.goto('/entrar?modo=criar');
  await bia.getByLabel('E-mail').fill('bia@teste.com');
  await bia.getByLabel('Senha').fill('senha-segura');
  await bia.locator('form').getByRole('button', { name: 'Criar conta' }).click();
  await bia.getByLabel('Código do convite').fill('ABCDEF1234');
  await bia.getByLabel('Seu nome').last().fill('Bia');
  await bia.getByRole('button', { name: /Entrar na casa/ }).click();
  await openTab(bia, 'Lista');
  await bia.getByLabel('Adicionar à lista').fill('Leite');
  await bia.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(bia.getByTestId('credit')).toHaveText('Pedido por Bia');
  await expect.poll(() => server.rows('items').map((r) => r.added_by)).toEqual(['Bia']);

  await ana.reload();
  await openTab(ana, 'Lista');
  await expect(ana.getByTestId('credit')).toHaveText('Pedido por Bia');
  await ana.getByRole('checkbox', { name: 'No carrinho: Leite' }).check();
  await expect.poll(() => server.rows('items').map((r) => r.picked_by)).toEqual(['Ana']);
  await bia.reload();
  await bia.getByRole('button', { name: /No carrinho/ }).click();
  await expect(bia.getByTestId('credit')).toHaveText('Ana pegou');
});
