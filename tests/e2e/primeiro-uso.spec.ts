// O passo a passo de quem acabou de entrar, e como rever depois.
import { expect, test } from '@playwright/test';
import { createFakeSupabase } from './fake-supabase';
import { enter, openHouse, sees, shot, watchErrors } from './helpers';

test('passo a passo: aparece ao entrar, responde ao toque e não volta sozinho', async ({ page, context }) => {
  await createFakeSupabase().connect(context, undefined, true);
  const errors = watchErrors(page);
  await enter(page);
  const guide = page.getByRole('dialog', { name: 'Como usar o Listaí' });
  await expect(guide.getByRole('heading', { name: 'Diga o que tem em casa' })).toBeFocused();
  await shot(page, 'guia-1');
  await guide.getByRole('button', { name: 'Leite: Tem. Mudar' }).click();
  await expect(guide.getByRole('button', { name: 'Leite: Acabando. Mudar' })).toBeVisible();

  // O que ficou acabando no passo 1 está na lista do passo 2.
  await guide.getByRole('button', { name: 'Continuar' }).click();
  await expect(guide.getByRole('listitem')).toHaveCount(2);
  await guide.getByRole('checkbox', { name: 'Peguei: Leite' }).check();
  await shot(page, 'guia-2');

  await guide.getByRole('button', { name: 'Continuar' }).click();
  await guide.getByRole('button', { name: 'Escanear' }).click();
  await guide.getByRole('button', { name: 'Escanear' }).click();
  await expect(guide.getByText('2 itens no carrinho')).toBeVisible();
  await expect(guide.getByText('33,39')).toBeVisible();
  await shot(page, 'guia-3');
  // Em celular pequeno, o botão de seguir continua à vista.
  await page.setViewportSize({ width: 360, height: 600 });
  await guide.getByRole('button', { name: 'Escanear' }).click();
  await expect(guide.getByRole('button', { name: 'Continuar' })).toBeInViewport({ ratio: 1 });
  await shot(page, 'guia-3-pequeno');
  await guide.getByRole('button', { name: 'Voltar' }).click();
  await expect(guide.getByRole('heading', { name: 'A lista se monta sozinha' })).toBeVisible();
  await guide.getByRole('button', { name: 'Continuar' }).click();
  await guide.getByRole('button', { name: 'Continuar' }).click();
  await shot(page, 'guia-4');
  await guide.getByRole('button', { name: 'Começar' }).click();
  await expect(guide).toHaveCount(0);

  // Os exemplos não viram dados da casa.
  await sees(page, 'Comece pela despensa');
  await page.reload();
  await sees(page, 'Comece pela despensa');
  await expect(guide).toHaveCount(0);

  await openHouse(page);
  await page.getByRole('button', { name: /Como usar o Listaí/ }).click();
  await expect(guide).toBeVisible();
  await guide.getByRole('button', { name: 'Pular' }).click();
  await expect(guide).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('passo a passo: Esc fecha, e o convite leva para a casa', async ({ page, context }) => {
  await createFakeSupabase().connect(context, undefined, true);
  await enter(page);
  const guide = page.getByRole('dialog', { name: 'Como usar o Listaí' });
  for (let i = 0; i < 3; i++) await guide.getByRole('button', { name: 'Continuar' }).click();
  await guide.getByRole('button', { name: 'Convidar alguém agora' }).click();
  await expect(page).toHaveURL(/\/casa$/);
  await expect(guide).toHaveCount(0);
  await page.getByRole('button', { name: /Como usar o Listaí/ }).click();
  await page.keyboard.press('Escape');
  await expect(guide).toHaveCount(0);
});

test('tela Casa: no computador fica em duas colunas; com letras grandes nada vaza', async ({
  page,
  context,
}) => {
  await createFakeSupabase().connect(context);
  await enter(page);
  await openHouse(page);
  await sees(page, 'Tudo sincronizado');
  await shot(page, 'casa-celular', true);
  await page.setViewportSize({ width: 1280, height: 800 });
  const people = (await page.getByRole('region', { name: 'Pessoas' }).boundingBox())!;
  const account = (await page.getByRole('region', { name: 'Conta e dados' }).boundingBox())!;
  expect(account.x).toBeGreaterThan(people.x + people.width);
  await shot(page, 'casa-pc');
  await page.getByRole('button', { name: 'Convidar alguém' }).click();
  await shot(page, 'casa-convite');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Grandes' }).click();
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 700 });
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll('main, main *')].some(
        (e) => e.getBoundingClientRect().right > innerWidth + 1,
      ),
    );
    expect(wide, `passa da tela com ${width}`).toBe(false);
  }
});
