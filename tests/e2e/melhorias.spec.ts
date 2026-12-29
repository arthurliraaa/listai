// Lista em lote, carrinho recolhido, situação pela etiqueta, Voltar, desperdício, reposição e contraste.
import { expect, test, type Page } from '@playwright/test';
import { inDays, onDevice, openTab, sees, shot, watchErrors } from './helpers';

test.beforeEach(({ page }) => onDevice(page));

const field = (page: Page) => page.getByRole('textbox', { name: 'Adicionar à lista' });
async function paste(page: Page, text: string) {
  await field(page).evaluate((input, value) => {
    const data = new DataTransfer();
    data.setData('text', value);
    input.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);
}

test('vários itens de uma vez, digitados e colados, e o carrinho recolhido', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/lista');
  await field(page).fill('2 kg de arroz, leite, pão');
  await expect(page.getByTestId('preview')).toHaveText('Vai entrar: Arroz (2 kg), Leite, Pão');
  await field(page).press('Enter');
  await sees(page, '3 itens na lista.');
  await expect(field(page)).toHaveValue('');
  await expect(page.getByTestId('list-row').filter({ hasText: 'Arroz' })).toContainText('2 kg');

  await paste(page, 'Lista de compras:\n- 6 ovos\n- Leite\n- Banana');
  await sees(page, '2 itens na lista. Leite já estava na lista.');
  await expect(page.getByTestId('list-row')).toHaveCount(5);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('list-row')).toHaveCount(3);
  await field(page).fill('leite');
  await field(page).press('Enter');
  await sees(page, 'Leite já estava na lista.');

  await page.getByRole('checkbox', { name: 'No carrinho: Leite' }).check();
  await expect(page.getByTestId('list-row')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Planejadas' })).toHaveCount(0);
  await shot(page, 'lista-comprando');
  await page.getByRole('button', { name: 'No carrinho (1)' }).click();
  await page.getByRole('checkbox', { name: 'No carrinho: Leite' }).click();
  await expect(page.getByRole('button', { name: 'Planejadas' })).toBeVisible();
  await expect(page.getByTestId('list-row')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('situação pela etiqueta, vencendo, desperdício e Voltar para onde estava', async ({ page }) => {
  const errors = watchErrors(page);
  for (const [name, days] of [
    ['Iogurte', 1],
    ['Queijo', 2],
    ['Presunto', 3],
    ['Leite', 4],
  ] as const) {
    await page.goto('/novo');
    await page.getByLabel('Nome').fill(name);
    await page.getByLabel('Validade (opcional)').fill(inDays(days));
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await sees(page, `${name} salvo`);
  }
  await openTab(page, 'Início');
  await expect(page.getByTestId('alert-card')).toHaveCount(3);
  await shot(page, 'inicio');
  await page.getByRole('link', { name: 'Ver todos (4)' }).click();
  await expect(page.getByTestId('tile')).toHaveCount(4);
  await expect(page.getByTestId('tile').first()).toContainText('Iogurte');
  await shot(page, 'despensa-vencendo');

  await page.getByRole('button', { name: 'Mudar a situação de Iogurte' }).click();
  await shot(page, 'despensa-situacao');
  await page.getByRole('dialog').getByRole('button', { name: 'Falta' }).click();
  await sees(page, 'Iogurte: falta.');
  await expect(page.getByTestId('tile')).toHaveCount(3);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByTestId('tile')).toHaveCount(4);

  // Editar e voltar não repete telas: um toque leva à busca de antes.
  await page.goto('/despensa?q=que');
  await page.getByRole('link', { name: 'Queijo' }).click();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.getByRole('button', { name: 'Estragou' }).click();
  await page.getByRole('link', { name: 'Voltar', exact: true }).click();
  await expect(page).toHaveURL(/\/despensa\?q=que$/);

  // Fechar o modo mercado leva para onde a pessoa estava.
  await openTab(page, 'Lista');
  await openTab(page, 'Escanear produto');
  await page.getByRole('link', { name: 'Fechar o leitor' }).click();
  await expect(page).toHaveURL(/\/lista$/);

  await openTab(page, 'Início');
  await page.getByRole('link', { name: /Desperdício em/ }).click();
  await sees(page, '1 item perdido');
  await expect(page.getByTestId('waste-row')).toContainText('Queijo');
  await shot(page, 'desperdicio');
  expect(errors).toEqual([]);
});

test('sugere repor pelo intervalo entre as compras', async ({ page }) => {
  await page.goto('/novo');
  await page.getByLabel('Nome').fill('Café');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await sees(page, 'Café salvo');
  await page.goto('/mercado/sem-codigo');
  await page.getByLabel('Nome do mercado').fill('Mercado A');
  await page.getByRole('button', { name: 'Salvar mercado' }).click();
  await page.getByTestId('type-option').filter({ hasText: 'Café' }).click();
  await page.getByLabel('Preço de cada (R$)').fill('18,90');
  await page.getByRole('button', { name: /^Adicionar ao carrinho/ }).click();
  await page.goto('/carrinho');
  await page.getByRole('button', { name: 'Finalizar compra e guardar em casa' }).click();
  await sees(page, 'Carrinho vazio');
  // Três compras, uma a cada 20 dias, a última há 20.
  await page.evaluate(
    (days) => {
      const data = JSON.parse(localStorage.getItem('feira.local')!);
      const [first] = Object.values<object>(data.prices);
      data.prices = Object.fromEntries(
        days.map((happenedOn: string, i: number) => [`p${i}`, { ...first, id: `p${i}`, happenedOn }]),
      );
      localStorage.setItem('feira.local', JSON.stringify(data));
    },
    [inDays(-60), inDays(-40), inDays(-20)],
  );
  await page.goto('/lista');
  await page.getByRole('button', { name: 'Café · a cada 20 dias' }).click();
  await expect(page.getByTestId('list-row')).toContainText('Café');
});

for (const colorScheme of ['light', 'dark'] as const)
  test(`contraste do contorno e do texto de exemplo (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/lista');
    const [border, hint] = await field(page).evaluate((input) => {
      const light = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.map((n) => {
          const c = Number(n) / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const ratio = (a: string, b: string) => {
        const [x, y] = [light(a), light(b)].sort((m, n) => n - m);
        return (x! + 0.05) / (y! + 0.05);
      };
      const own = getComputedStyle(input);
      return [
        ratio(own.borderTopColor, getComputedStyle(document.body).backgroundColor),
        ratio(getComputedStyle(input, '::placeholder').color, own.backgroundColor),
      ];
    });
    expect(border).toBeGreaterThanOrEqual(3);
    expect(hint).toBeGreaterThanOrEqual(4.5);
  });
