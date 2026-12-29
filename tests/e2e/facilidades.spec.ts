// Sugestões ao digitar, compartilhar a lista e letras grandes.
import { expect, test } from '@playwright/test';
import { onDevice, openHouse, openTab, sees, watchErrors } from './helpers';

test('sugestão entra na lista, a lista é compartilhada e as letras grandes ficam salvas', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data: { text: string }) => {
        (window as never as { shared: string }).shared = data.text;
      },
    });
  });
  await onDevice(page);
  const errors = watchErrors(page);
  await page.goto('/lista');
  await page.getByRole('textbox', { name: 'Adicionar à lista' }).fill('maca');
  await page.getByRole('group', { name: 'Sugestões' }).getByRole('button', { name: 'Macarrão' }).click();
  await expect(page.getByTestId('list-row')).toContainText('Macarrão');
  await page.getByRole('button', { name: 'Compartilhar lista' }).click();
  expect(await page.evaluate(() => (window as never as { shared: string }).shared)).toContain('- Macarrão');

  await openTab(page, 'Início');
  await openHouse(page);
  await page.getByRole('group', { name: 'Letras' }).getByRole('button', { name: 'Grandes' }).click();
  await page.reload();
  await sees(page, 'Letras');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('19px');
  expect(errors).toEqual([]);
});
