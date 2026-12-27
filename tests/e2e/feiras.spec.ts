// Feiras planejadas: duas feiras, estoque dividido por data, avulsos, limite e exclusão.
import { expect, test, type Page } from '@playwright/test';
import { inDays, shot, watchErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('feira.backend', 'local'));
});

async function setup(page: Page) {
  await page.goto('/novo');
  await page.getByLabel('Nome').fill('Farinha de trigo');
  await page.getByLabel('Quantidade').fill('500');
  await page.getByLabel('Unidade').selectOption('g');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.goto('/receitas/nova');
  await page.getByLabel('Nome da receita').fill('Pão caseiro');
  await page.getByLabel('Adicionar ingrediente').fill('500 g de farinha de trigo');
  await page.getByRole('button', { name: 'Salvar receita' }).click();
  await expect(page.getByRole('heading', { name: 'Pão caseiro' })).toBeVisible();
}

async function newPlan(page: Page, name: string, date: string, limit = '') {
  await page.goto('/lista');
  await page.getByRole('button', { name: 'Planejadas' }).click();
  await page.getByRole('link', { name: 'Nova feira' }).click();
  await page.getByLabel('Nome da feira').fill(name);
  await page.getByLabel('Data prevista da compra (opcional)').fill(date);
  await page.getByLabel('Limite em reais (opcional)').fill(limit);
  await page.getByRole('button', { name: 'Criar feira' }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

async function addRecipe(page: Page, name: string, scale = '1 receita') {
  await page.getByRole('button', { name: 'Adicionar receita' }).click();
  const sheet = page.getByRole('dialog', { name: 'Adicionar receita' });
  await sheet.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  await sheet.getByRole('button', { name: scale }).click();
  await sheet.getByRole('button', { name: 'Adicionar à feira' }).click();
  await expect(sheet).toBeHidden();
}

async function addItem(page: Page, text: string) {
  await page.getByRole('button', { name: 'Adicionar avulso' }).click();
  const sheet = page.getByRole('dialog', { name: 'Adicionar avulso' });
  await sheet.getByLabel('O que comprar').fill(text);
  await sheet.getByRole('button', { name: 'Adicionar à feira' }).click();
  await expect(sheet).toBeHidden();
}

test('duas feiras dividem o que há em casa, somam avulsos e acompanham mudanças', async ({ page }) => {
  const errors = watchErrors(page);
  await setup(page);

  await newPlan(page, 'Feira da semana', inDays(3), '80,00');
  await addRecipe(page, 'Pão caseiro');
  const have = page.getByRole('region', { name: 'Já tem em casa' });
  const buy = page.getByRole('region', { name: 'Comprar' });
  await expect(have).toContainText('Farinha de trigo');
  await shot(page, 'feira-com-tudo');

  // A segunda enxerga só o que sobrou: nada.
  await newPlan(page, 'Feira do mês', inDays(20));
  await addRecipe(page, 'Pão caseiro');
  await expect(buy).toContainText('Farinha de trigo');
  await expect(page.getByText('Considera o que "Feira da semana" já usa')).toBeVisible();
  await addItem(page, 'café');
  await expect(buy).toContainText('comprar 1 unidade');
  await expect(page.getByText('2 itens sem preço ficaram fora do valor.')).toBeVisible();
  await shot(page, 'feira-segunda');

  await page.getByRole('link', { name: 'Voltar às feiras' }).click();
  await expect(page.getByTestId('plan-card')).toHaveCount(2);
  await expect(page.getByTestId('plan-card').first()).toContainText('Feira da semana');
  await shot(page, 'feiras');

  // Tirar a receita da primeira devolve a farinha para a segunda; o avulso fica.
  await page.getByTestId('plan-card').first().click();
  await page.getByRole('button', { name: 'Tirar Pão caseiro da feira' }).click();
  await expect(page.getByText('Feira vazia')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar às feiras' }).click();
  await page.getByTestId('plan-card').nth(1).click();
  await expect(have).toContainText('Farinha de trigo');
  await expect(page.getByTestId('plan-entry')).toHaveCount(2);

  // Trocar a quantidade pela própria linha da receita.
  await page.getByTestId('plan-entry').filter({ hasText: 'Pão caseiro' }).getByRole('button').first().click();
  const sheet = page.getByRole('dialog', { name: 'Adicionar receita' });
  await sheet.getByRole('button', { name: 'Dobro' }).click();
  await sheet.getByRole('button', { name: 'Salvar quantidade' }).click();
  await expect(buy).toContainText('Farinha de trigo');

  // Excluir a feira, com desfazer.
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Excluir feira' }).click();
  await expect(page.getByTestId('plan-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('plan-card')).toHaveCount(2);

  expect(errors).toEqual([]);
});

test('comprar uma feira: enviar, atualizar, finalizar, concluir e reabrir', async ({ page }) => {
  const errors = watchErrors(page);
  await setup(page);
  await newPlan(page, 'Antes', inDays(3));
  await addRecipe(page, 'Pão caseiro');
  await newPlan(page, 'Depois', inDays(20));
  await addRecipe(page, 'Pão caseiro');
  await addItem(page, 'café');

  await page.getByRole('button', { name: 'Enviar para a lista' }).click();
  await expect(page.getByRole('link', { name: 'Já está na lista. Ver a lista' })).toBeVisible();

  // Tirar o avulso deixa a lista velha; atualizar arruma.
  await page.getByRole('button', { name: 'Tirar Café da feira' }).click();
  await expect(page.getByText('a lista está desatualizada')).toBeVisible();
  await shot(page, 'feira-desatualizada');
  await page.getByRole('button', { name: 'Atualizar a lista' }).click();
  await expect(page.getByRole('link', { name: 'Já está na lista. Ver a lista' })).toBeVisible();

  await page.getByRole('link', { name: 'Já está na lista. Ver a lista' }).click();
  const row = page.getByTestId('list-row').filter({ hasText: 'Farinha de trigo' });
  await expect(row).toContainText('Depois: 500 g');
  await row.getByRole('checkbox').check();
  await page.getByRole('button', { name: /^Finalizar compra/ }).click();

  await page.getByRole('button', { name: 'Planejadas' }).click();
  await page.getByTestId('plan-card').filter({ hasText: 'Depois' }).click();
  await expect(page.getByRole('region', { name: 'Já tem em casa' })).toContainText('Farinha de trigo');
  await page.getByRole('button', { name: 'Concluir feira' }).click();
  const sheet = page.getByRole('dialog', { name: 'Concluir feira' });
  await shot(page, 'painel-concluir');
  await sheet.getByRole('button', { name: 'Concluir feira' }).click();
  await expect(page.getByText(/^Concluída em/)).toBeVisible();
  await page.getByRole('link', { name: 'Voltar às feiras' }).click();
  await expect(page.getByTestId('plan-card')).toHaveCount(1);
  await expect(page.getByTestId('done-plan')).toContainText('Depois');
  await shot(page, 'feiras-concluidas');
  await page.getByTestId('done-plan').click();
  await page.getByRole('button', { name: 'Repetir feira' }).click();
  await expect(page.getByRole('button', { name: 'Concluir feira' })).toBeVisible();
  await page.getByRole('link', { name: 'Voltar às feiras' }).click();
  // Com uma aberta de mesmo nome, repetir de novo avisa em vez de duplicar.
  await page.getByTestId('done-plan').click();
  await page.getByRole('button', { name: 'Repetir feira' }).click();
  await expect(page.getByText('Já existe uma feira aberta com esse nome')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar às feiras' }).click();
  await page.getByTestId('done-plan').click();
  await page.getByRole('button', { name: 'Reabrir feira' }).click();
  await expect(page.getByRole('button', { name: 'Concluir feira' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('atalho na receita e resumo no Início', async ({ page }) => {
  const errors = watchErrors(page);
  await setup(page);
  const openRecipe = async () => {
    await page.goto('/receitas');
    await page.getByTestId('recipe-card').filter({ hasText: 'Pão caseiro' }).click();
    await page.getByRole('button', { name: 'Adicionar a uma feira' }).click();
  };
  const sheet = page.getByRole('dialog', { name: 'Adicionar a uma feira' });

  // Sem feira aberta, o atalho leva a criar uma.
  await openRecipe();
  await sheet.getByRole('link', { name: 'Planejar uma feira' }).click();
  await page.getByLabel('Nome da feira').fill('Semana');
  await page.getByRole('button', { name: 'Criar feira' }).click();
  await expect(page.getByRole('heading', { name: 'Semana', level: 1 })).toBeVisible();

  await openRecipe();
  await sheet.getByRole('button', { name: 'Dobro' }).click();
  await shot(page, 'painel-atalho');
  await sheet.getByRole('button', { name: 'Adicionar à feira' }).click();
  await expect(page.getByText('Pão caseiro entrou em "Semana".')).toBeVisible();

  await page.goto('/');
  const summary = page.getByTestId('next-plan');
  await expect(summary).toContainText('Semana');
  await expect(summary).toContainText('1 item para comprar');
  await shot(page, 'inicio-feira');
  await summary.click();
  await expect(page.getByTestId('plan-entry')).toContainText('Dobro');

  expect(errors).toEqual([]);
});

test('limite inválido avisa e a aba Lista continua marcada nas planejadas', async ({ page }) => {
  await page.goto('/lista/feiras/nova');
  await page.getByLabel('Nome da feira').fill('Hoje');
  await page.getByLabel('Limite em reais (opcional)').fill('muito');
  await page.getByRole('button', { name: 'Criar feira' }).click();
  await expect(page.getByRole('alert')).toContainText('Limite inválido');
  await page.goto('/lista/feiras');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link', { name: 'Lista' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Dia a dia' }).click();
  await expect(page).toHaveURL(/\/lista$/);
});
