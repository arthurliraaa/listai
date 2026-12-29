// No mercado: ler códigos, registrar preços, carrinho, previsão e histórico. A busca na internet é simulada.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { barcodePhoto } from './barcode';
import { openTab, sees, shot, watchErrors, withSecurityPolicy } from './helpers';

const CODE = '7891000100103';
const UNKNOWN = '7891234567895';

async function fakeLookup(context: BrowserContext) {
  const asked: string[] = [];
  await context.route('https://world.openfoodfacts.org/**', async (route) => {
    const url = route.request().url();
    asked.push(url);
    const found = url.includes(CODE);
    await route.fulfill({
      status: found ? 200 : 404,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/json',
      body: JSON.stringify(
        found
          ? {
              product: {
                product_name: 'Leite Condensado Integral',
                brands: 'Moça',
                product_quantity: 395,
                product_quantity_unit: 'g',
              },
            }
          : { status: 'failure' },
      ),
    });
  });
  return asked;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('feira.backend', 'local'));
});

async function newMarket(page: Page, name: string) {
  await page.getByLabel('Nome do mercado').fill(name);
  await page.getByRole('button', { name: 'Salvar mercado' }).click();
}
async function typeCode(page: Page, code: string) {
  await page.getByLabel('Código de barras').fill(code);
  await page.getByRole('button', { name: 'Buscar' }).click();
}
const total = (page: Page) => page.getByTestId('forecast-total');

test('uma feira completa: código, item sem código, carrinho, previsão e histórico', async ({
  page,
  context,
}) => {
  const errors = watchErrors(page);
  const asked = await fakeLookup(context);
  await page.goto('/lista');
  const field = page.getByRole('textbox', { name: 'Adicionar à lista' });
  await field.fill('Leite condensado');
  await field.press('Enter');
  await field.fill('Banana');
  await field.press('Enter');
  await sees(page, 'Anote preços para ver a previsão');

  await openTab(page, 'Escanear produto');
  await sees(page, 'Em qual mercado você está?');
  await newMarket(page, 'Mercado A');
  await typeCode(page, '7891000100104');
  await sees(page, 'Código inválido');
  await shot(page, '30-leitor');
  await typeCode(page, CODE);

  // O nome vem da busca e o tipo é reconhecido pelo item da lista.
  await expect(page.getByLabel('Tipo (como aparece na lista)')).toHaveValue('Leite condensado');
  await expect(page.getByLabel('Marca', { exact: true })).toHaveValue('Moça');
  await expect(page.getByLabel('Tamanho da embalagem')).toHaveValue('395');
  await sees(page, 'Open Food Facts');
  await page.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();
  await sees(page, 'Informe o preço');
  await page.getByLabel('Preço de cada (R$)').fill('7,90');
  await page.getByLabel('Quantidade').fill('2');
  await sees(page, 'R$ 20,00/kg');
  await sees(page, 'Com este item, a previsão passa a R$ 15,80');
  await page.getByText('Validade (opcional)').click();
  await page.getByLabel('Validade (opcional)').fill('2027-03-10');
  await shot(page, '31-registrar');
  await page.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();
  await sees(page, 'Leite condensado no carrinho');

  await page.getByRole('link', { name: 'Item sem código' }).click();
  await page.getByTestId('type-option').filter({ hasText: 'Banana' }).click();
  await page.getByLabel('Preço por kg (R$)').fill('5,49');
  await page.getByLabel('Peso (kg)').fill('1,2');
  await sees(page, 'Total R$ 6,59');
  await page.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();

  await page.getByRole('link', { name: 'Ver carrinho e previsão' }).click();
  await expect(page.getByTestId('cart-row')).toHaveCount(2);
  await expect(total(page)).toHaveText(/22,39/);
  await shot(page, '32-carrinho');
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot(page, '38-carrinho-escuro');
  await page.goto('/mercado/sem-codigo');
  await shot(page, '39-sem-codigo-escuro');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/carrinho');
  await page.getByRole('button', { name: 'Finalizar compra e guardar em casa' }).click();
  await page.getByRole('button', { name: 'Finalizar sem validade' }).click();
  await sees(page, '2 itens guardados em casa');
  await sees(page, 'Carrinho vazio');

  await page.goto('/despensa');
  await page.getByRole('link', { name: /Leite condensado/ }).click();
  await sees(page, '2 un');
  await sees(page, 'R$ 7,90');
  await sees(page, 'Comprado em');

  // Segunda feira: a lista já tem previsão e o código é reconhecido sem consultar a internet.
  await page.getByRole('button', { name: 'Falta', exact: true }).click();
  await page.goto('/lista');
  await expect(total(page)).toHaveText(/15,80/);
  await sees(page, 'sobre R$ 22,39');
  await shot(page, '33-lista-previsao');
  await openTab(page, 'Início');
  await sees(page, 'Próxima feira, previsão');

  const before = asked.length;
  await openTab(page, 'Escanear produto');
  await typeCode(page, CODE);
  await expect(page.getByTestId('previous-price')).toContainText('R$ 7,90');
  await page.getByLabel('Preço de cada (R$)').fill('8,69');
  await expect(page.getByTestId('previous-price')).toContainText('10,0%');
  await page.getByRole('button', { name: 'Usar R$ 7,90' }).click();
  await expect(page.getByLabel('Preço de cada (R$)')).toHaveValue('7,90');
  expect(asked.length).toBe(before);
  expect(errors.filter((e) => !e.includes('404'))).toEqual([]);
});

test('anotar preços em dois mercados, comparar, excluir e cuidar dos mercados', async ({ page, context }) => {
  const errors = watchErrors(page);
  await fakeLookup(context);
  await page.goto('/precos');
  await sees(page, 'Nenhum preço ainda');
  await page.getByRole('link', { name: 'Anotar o primeiro preço' }).click();
  await newMarket(page, 'Mercado A');
  await page.getByRole('searchbox', { name: 'Buscar ou digitar o item' }).fill('Molho de tomate');
  await page.getByRole('button', { name: 'Registrar "Molho de tomate"' }).click();

  async function note(price: string, brand: string, size: string, date: string) {
    await page.getByText('Marca e tamanho (opcional)').click();
    await page.getByLabel('Marca', { exact: true }).fill(brand);
    await page.getByLabel('Tamanho da embalagem').fill(size);
    await page.getByLabel('Preço de cada (R$)').fill(price);
    await page.getByLabel('Data').fill(date);
    await page.getByRole('button', { name: /Salvar preço em/ }).click();
    await expect(page).toHaveURL(/\/precos\?tipo=/);
  }
  await note('3,99', 'Marca A', '300', '2026-09-05');
  await page.getByRole('link', { name: 'Anotar', exact: true }).click();
  await note('4,29', 'Marca A', '300', '2026-10-20');
  await sees(page, '7,5%');
  await expect(page.getByRole('group', { name: /Gráfico de preço/ })).toBeVisible();
  await page.getByRole('img', { name: /05\/09/ }).focus();
  await sees(page, '05/09: R$ 3,99');
  await shot(page, '36-grafico');
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot(page, '37-grafico-escuro');
  await page.emulateMedia({ colorScheme: 'light' });

  await page.getByRole('link', { name: 'Anotar', exact: true }).click();
  await page.getByRole('button', { name: 'Novo mercado' }).click();
  await newMarket(page, 'Atacado B');
  await expect(page.getByRole('radio', { name: 'Atacado B' })).toBeChecked();
  await note('5,90', 'Marca B', '500', '2026-10-21');
  await expect(page.getByTestId('ranking-row').first()).toContainText('Marca B');
  await expect(page.getByTestId('ranking-row').first()).toContainText('R$ 11,80/kg');
  await expect(page.getByTestId('price-record')).toHaveCount(3);
  await shot(page, '34-precos');

  await page.getByRole('button', { name: /Excluir preço de R\$.5,90/ }).click();
  await expect(page.getByTestId('price-record')).toHaveCount(2);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('price-record')).toHaveCount(3);
  // Anotar não coloca nada na despensa nem na lista.
  await page.goto('/despensa');
  await sees(page, 'A despensa está vazia');

  await page.goto('/mercados');
  const row = page.getByTestId('market-row').filter({ hasText: 'Atacado B' });
  await row.getByRole('button', { name: 'Renomear' }).click();
  await page.getByLabel('Novo nome').fill('Mercado A');
  await page.getByRole('button', { name: 'Salvar nome' }).click();
  await sees(page, 'Já existe um mercado');
  await page.getByLabel('Novo nome').fill('Atacadão B');
  await page.getByRole('button', { name: 'Salvar nome' }).click();
  const renamed = page.getByTestId('market-row').filter({ hasText: 'Atacadão B' });
  await renamed.getByRole('button', { name: 'Excluir' }).click();
  await renamed.getByRole('button', { name: 'Toque de novo para excluir' }).click();
  await expect(page.getByTestId('market-row')).toHaveCount(1);
  await page.goto('/precos?tipo=Molho%20de%20tomate');
  await expect(page.getByTestId('price-record')).toHaveCount(3);
  await sees(page, 'Atacadão B');
  expect(errors).toEqual([]);
});

test('tirar do carrinho, desmarcar na lista, código de balança e produto desconhecido', async ({
  page,
  context,
}) => {
  const errors = watchErrors(page);
  await fakeLookup(context);
  await page.goto('/mercado');
  await newMarket(page, 'Mercado A');
  await typeCode(page, '2000000012346');
  await sees(page, 'Código da balança');
  await page.getByRole('button', { name: 'Ler outro' }).click();

  await typeCode(page, UNKNOWN);
  await sees(page, 'Produto novo');
  await page.getByLabel('Tipo (como aparece na lista)').fill('Biscoito');
  await page.getByLabel('Preço de cada (R$)').fill('3,50');
  await page.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();
  // Na próxima leitura o app já conhece o produto.
  await typeCode(page, UNKNOWN);
  await sees(page, 'Já no carrinho: 1 × R$ 3,50');
  await page.getByRole('button', { name: 'Ler outro' }).click();

  await page.goto('/carrinho');
  await page.getByRole('button', { name: 'Tirar Biscoito do carrinho' }).click();
  await expect(page.getByTestId('cart-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('cart-row')).toHaveCount(1);

  await page.goto('/lista');
  await page.getByRole('button', { name: 'No carrinho (1)' }).click();
  await page.getByRole('checkbox', { name: 'No carrinho: Biscoito' }).click();
  await sees(page, '≈ R$ 3,50');
  await page.goto('/carrinho');
  await expect(page.getByTestId('cart-row')).toHaveCount(0);
  expect(errors.filter((e) => !e.includes('404'))).toEqual([]);
});

test('foto do código é lida pelo motor do próprio app, com as regras de segurança da publicação', async ({
  page,
  context,
  baseURL,
}) => {
  const errors = watchErrors(page);
  await fakeLookup(context);
  await withSecurityPolicy(context, baseURL!);
  const requests: string[] = [];
  context.on('request', (r) => requests.push(r.url()));

  await page.goto('/mercado');
  await newMarket(page, 'Mercado A');
  await page.locator('input[type=file]').setInputFiles(await barcodePhoto(page, CODE));
  await expect(page.getByLabel('Tipo (como aparece na lista)')).toHaveValue('Leite Condensado Integral');
  await expect(page).toHaveURL(new RegExp(`codigo=${CODE}`));
  // O motor vem do próprio app, não de um servidor de terceiros.
  expect(requests.some((u) => u.startsWith(baseURL!) && u.endsWith('.wasm'))).toBe(true);
  expect(requests.filter((u) => u.includes('jsdelivr'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('o leitor funciona sem internet depois de instalado', async ({ page, context }) => {
  await page.goto('/mercado');
  await newMarket(page, 'Mercado A');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto('/mercado');
  await page.locator('input[type=file]').setInputFiles(await barcodePhoto(page, CODE));
  await sees(page, 'Sem resposta da busca');
  await page.getByLabel('Tipo (como aparece na lista)').fill('Leite condensado');
  await page.getByLabel('Preço de cada (R$)').fill('7,90');
  await page.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();
  await sees(page, 'Leite condensado no carrinho');
});
