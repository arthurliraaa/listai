// Uso no próprio aparelho, sem servidor.
import { expect, test, type Page } from '@playwright/test';
import { inDays, openHouse, openTab, sees, shot, watchErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('feira.backend', 'local'));
});

async function addItem(page: Page, name: string, fields: { expires?: string; alert?: string } = {}) {
  await page.goto('/novo');
  await page.getByLabel('Nome').fill(name);
  if (fields.expires) await page.getByLabel('Validade (opcional)').fill(fields.expires);
  if (fields.alert !== undefined)
    await page.getByLabel('Alerta de validade (opcional)').selectOption(fields.alert);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page).toHaveURL(/\/despensa/);
}

test('cadastro: atalho, sugestão, validações e texto seguro', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await sees(page, 'Comece pela despensa');
  await shot(page, '01-inicio-vazio');
  await page.getByRole('button', { name: 'Arroz', exact: true }).click();
  await page.getByRole('button', { name: 'Detergente', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar 2 itens' }).click();
  await sees(page, '2 itens guardados na despensa');

  await openTab(page, 'Despensa');
  await page.getByRole('link', { name: 'Adicionar alimento' }).click();
  await page.getByLabel('Nome').fill('Molho de tomate');
  await expect(page.getByLabel('Setor no mercado')).toHaveValue('molhos');
  await expect(page.getByLabel('Alerta de validade (opcional)')).toHaveCount(0);
  await page.getByLabel('Quantidade').fill('2');
  await page.getByLabel('Unidade').selectOption('pote');
  await page.getByLabel('Validade (opcional)').fill(inDays(2));
  await expect(page.getByLabel('Alerta de validade (opcional)')).toHaveValue('7');
  await shot(page, '02-novo');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await sees(page, '2 potes');

  const evil = '<img src=x onerror="window.__xss=1">';
  await addItem(page, evil);
  await sees(page, evil);
  expect(await page.evaluate(() => (window as never as { __xss?: number }).__xss)).toBeUndefined();

  await page.goto('/novo');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await sees(page, 'Dê um nome ao item');
  await page.getByLabel('Nome').fill('arroz');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await sees(page, 'Já existe "Arroz"');

  await page.getByLabel('Nome').fill('Café');
  await page.getByRole('button', { name: 'Salvar e adicionar outro' }).click();
  await expect(page.getByLabel('Nome')).toHaveValue('');

  await page.goto('/despensa');
  const search = page.getByRole('searchbox', { name: 'Buscar na despensa' });
  await search.pressSequentially('molho');
  await expect(page.getByTestId('tile')).toHaveCount(1);
  await expect(search).toBeFocused();
  await search.fill('');
  await shot(page, '03-despensa');
  expect(errors).toEqual([]);
});

test('alerta de validade: opcional, configurável e com aviso na barra', async ({ page }) => {
  const errors = watchErrors(page);
  await addItem(page, 'Iogurte', { expires: inDays(2) });
  await addItem(page, 'Queijo', { expires: inDays(20) });
  await addItem(page, 'Leite', { expires: inDays(3), alert: '' });

  await openTab(page, 'Início');
  await expect(page.getByTestId('alert-card')).toHaveCount(1);
  await expect(page.getByTestId('alert-badge')).toHaveText('1');
  await sees(page, '1 alerta de validade');

  // Aumentar a antecedência do queijo cria um alerta.
  await openTab(page, 'Despensa');
  await page.getByRole('link', { name: /Queijo/ }).click();
  await page.getByLabel('Alerta de validade').selectOption({ label: '30 dias antes' });
  await sees(page, 'Alerta atualizado');
  await page.goto('/');
  await expect(page.getByTestId('alert-card')).toHaveCount(2);
  await expect(page.getByTestId('alert-badge')).toHaveText('2');
  await shot(page, '04-inicio-alertas');

  // Desligar tira o item dos alertas, sem apagar a validade.
  await page.getByTestId('alert-card').filter({ hasText: 'Iogurte' }).click();
  await shot(page, '05-item');
  await page.getByLabel('Alerta de validade').selectOption({ label: 'Não avisar' });
  await sees(page, 'Alerta desligado');
  await sees(page, 'Vence em 2 dias');
  await page.getByRole('link', { name: 'Voltar' }).click();
  await openTab(page, 'Início');
  await expect(page.getByTestId('alert-card')).toHaveCount(1);
  await expect(page.getByTestId('alert-badge')).toHaveText('1');

  // A escolha continua salva.
  await page.reload();
  await expect(page.getByTestId('alert-card')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('usar, estragar e desfazer', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/novo');
  await page.getByLabel('Nome').fill('Iogurte');
  await page.getByLabel('Quantidade').fill('2');
  await page.getByLabel('Unidade').selectOption('pote');
  await page.getByLabel('Validade (opcional)').fill(inDays(2));
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.getByTestId('tile').click();
  await page.getByRole('button', { name: 'Usei 1 pote' }).click();
  await sees(page, 'Resta 1 pote');
  await page.getByRole('button', { name: 'Estragou' }).click();
  await sees(page, 'Desperdício registrado');
  await page.getByRole('link', { name: 'Voltar' }).click();
  await openTab(page, 'Início');
  await sees(page, '1 registro');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await sees(page, 'nenhum');
  await expect(page.getByTestId('alert-card')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('lista, finalizar compra, editar e excluir', async ({ page }) => {
  const errors = watchErrors(page);
  await addItem(page, 'Arroz');
  await openTab(page, 'Lista');
  const field = page.getByRole('textbox', { name: 'Adicionar à lista' });
  await field.fill('Banana');
  await field.press('Enter');
  await sees(page, 'Hortifrúti');
  await expect(field).toHaveValue('');
  await field.fill('Arroz');
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await sees(page, 'adicionado à lista');
  await shot(page, '06-lista');
  await page.getByRole('checkbox', { name: 'No carrinho: Banana' }).check();
  await page.getByRole('button', { name: 'Finalizar compra (1)' }).click();
  await page.getByRole('group', { name: 'Validade: Banana' }).getByRole('button', { name: '3 dias' }).click();
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click();
  await sees(page, '1 item guardado em casa');
  await expect(page.getByText('Hortifrúti')).toHaveCount(0);

  await openTab(page, 'Despensa');
  await expect(page.getByTestId('tile').filter({ hasText: 'Banana' })).toContainText('3 dias');
  await page.getByRole('link', { name: /Banana/ }).click();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Nome').fill('Banana prata');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await sees(page, 'Banana prata salvo');
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Excluir item' }).click();
  await page.getByRole('button', { name: 'Toque de novo para excluir' }).click();
  await sees(page, 'Banana prata excluído');
  await expect(page.getByTestId('tile')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('tile')).toHaveCount(2);

  await page.goto('/item/nao-existe');
  await sees(page, 'Item não encontrado');
  expect(errors).toEqual([]);
});

test('tema, tela estreita e uso sem internet', async ({ page, context }) => {
  const errors = watchErrors(page);
  await addItem(page, 'Supercalifragilisticoexpialidociosoprodutodelimpeza', { expires: inDays(1) });
  await addItem(page, 'Arroz');
  await openHouse(page);
  await sees(page, 'Dados neste aparelho');
  await shot(page, '07-casa');
  await page.getByRole('button', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');
  for (const [tab, name] of [
    ['Início', '08-inicio-escuro'],
    ['Despensa', '09-despensa-escuro'],
    ['Lista', '10-lista-escuro'],
  ] as const) {
    await openTab(page, tab);
    await shot(page, name);
  }

  await page.setViewportSize({ width: 320, height: 640 });
  await openTab(page, 'Despensa');
  const href = await page.getByRole('link', { name: /Supercali/ }).getAttribute('href');
  const id = href!.split('/').pop();
  const market = ['/mercado', '/mercado/sem-codigo', '/carrinho', '/anotar', '/precos', '/mercados'];
  for (const path of [
    '/',
    '/despensa',
    '/lista',
    '/casa',
    '/novo',
    `/item/${id}`,
    `/editar/${id}`,
    ...market,
    '/desperdicio',
    '/receitas',
    '/receitas/nova',
  ]) {
    await page.goto(path);
    await page.locator('main').waitFor();
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll('#root > div, main')].some((e) => e.scrollWidth > e.clientWidth + 1),
    );
    expect(wide, `rolagem lateral em ${path}`).toBe(false);
  }
  await shot(page, '11-editar-320');

  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto('/despensa');
  await sees(page, 'Arroz');
  expect(errors).toEqual([]);
});
