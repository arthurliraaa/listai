// As animações não podem prender a pessoa nem esconder nada, com ou sem "reduzir movimento" no aparelho.
import { expect, test } from '@playwright/test';
import { createFakeSupabase } from './fake-supabase';
import { onDevice, openTab, sees, shot, watchErrors } from './helpers';

test.use({ serviceWorkers: 'block' });

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`painel, lista e menu com movimento "${reducedMotion}"`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await onDevice(page);
    const errors = watchErrors(page);
    await page.goto('/lista');
    const field = page.getByRole('textbox', { name: 'Adicionar à lista' });
    await field.fill('arroz, tomate, leite, pão');
    await field.press('Enter');
    await expect(page.getByTestId('list-row')).toHaveCount(4);
    await page.getByRole('checkbox', { name: 'No carrinho: Tomate' }).check();
    await expect(page.getByTestId('list-row')).toHaveCount(3);

    await openTab(page, 'Início');
    await sees(page, '1 de 4 no carrinho');
    await shot(page, `inicio-novo-${reducedMotion}`);

    await openTab(page, 'Despensa');
    const open = page.getByRole('button', { name: 'Mudar a situação de Arroz' });
    // Cada jeito de fechar o painel funciona, e ele abre de novo em seguida.
    for (const close of [
      () => page.keyboard.press('Escape'),
      () => page.getByRole('button', { name: 'Cancelar' }).click(),
      () => page.mouse.click(190, 40),
    ]) {
      await open.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await close();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    const running = await page.evaluate(() => document.getAnimations().length);
    if (reducedMotion === 'reduce') expect(running).toBe(0);
    expect(errors).toEqual([]);
  });

  test(`apresentação inteira visível com movimento "${reducedMotion}"`, async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion });
    await createFakeSupabase().connect(context);
    await page.goto('/');
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const block of await page.locator('.reveal').all()) {
        await block.evaluate((e) => e.scrollIntoView({ block: 'end' }));
        await expect
          .poll(() => block.evaluate((e) => Number(getComputedStyle(e).opacity)))
          .toBeGreaterThan(0.95);
      }
      if (reducedMotion === 'reduce') {
        await page.evaluate(() => scrollTo(0, 0));
        await shot(page, `apresentacao-${width}`, true);
      }
    }
    const mock = page.getByRole('img', { name: /Exemplo da lista/ });
    await mock.scrollIntoViewIfNeeded();
    await expect(mock).toContainText(reducedMotion === 'reduce' ? '1 de 4 no carrinho' : 'Tudo no carrinho', {
      timeout: 8000,
    });
  });
}

test('a abertura aparece e sai da frente sozinha', async ({ page }) => {
  await onDevice(page);
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('#abertura')).toBeVisible();
  await expect(page.locator('#abertura')).toHaveCount(0, { timeout: 4000 });
  expect(errors).toEqual([]);
});
