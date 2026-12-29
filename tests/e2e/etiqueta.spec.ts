import { expect, test, type Page } from '@playwright/test';
import { onDevice, shot, watchErrors, withSecurityPolicy } from './helpers';

// A política de segurança só vale se o service worker não entregar as páginas por conta própria.
test.use({ serviceWorkers: 'block' });

/** Desenha uma etiqueta e devolve a imagem, como se fosse a foto. */
async function photo(page: Page, html: string) {
  const sheet = await page.context().newPage();
  await sheet.setContent(
    `<body style="margin:0;background:#fff;color:#111;font-family:Arial,sans-serif;width:600px;padding:24px">${html}</body>`,
  );
  const buffer = await sheet.screenshot();
  await sheet.close();
  return { name: 'etiqueta.png', mimeType: 'image/png', buffer };
}

test('a foto da etiqueta preenche o preço, sem sair do aparelho', async ({ page, context, baseURL }) => {
  await withSecurityPolicy(context, baseURL!);
  await onDevice(page);
  const errors = watchErrors(page);
  const outside: string[] = [];
  context.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL!)) outside.push(r.url());
  });
  await page.goto('/mercado/sem-codigo');
  await page.getByLabel('Nome do mercado').fill('Mercado A');
  await page.getByRole('button', { name: 'Salvar mercado' }).click();
  await page.getByLabel('Buscar ou digitar o item').fill('Arroz');
  await page.getByRole('button', { name: 'Registrar "Arroz"' }).click();

  const camera = page.getByLabel('Ler o preço por foto');
  await camera.setInputFiles(
    await photo(
      page,
      `<div style="font-size:30px;font-weight:bold">ARROZ TIPO 1 5 KG</div>
       <div style="font-size:110px;font-weight:bold">R$ 27,90</div>
       <div style="font-size:22px">R$ 5,58/kg</div>
       <div style="font-size:18px">7893500018452 &nbsp; 26/12/2026</div>`,
    ),
  );
  await expect(page.getByLabel('Preço de cada (R$)')).toHaveValue('27,90', { timeout: 30_000 });
  await expect(page.getByTestId('tag-photo')).toContainText('Confira antes de salvar');
  await shot(page, 'etiqueta-lida');

  await camera.setInputFiles(
    await photo(
      page,
      `<div style="font-size:36px;font-weight:bold">BANANA PRATA</div>
       <div style="font-size:110px;font-weight:bold">6,49 /kg</div>`,
    ),
  );
  await expect(page.getByLabel('Preço por kg (R$)')).toHaveValue('6,49', { timeout: 30_000 });

  await camera.setInputFiles(await photo(page, '<div style="font-size:60px">PROMOÇÃO</div>'));
  await expect(page.getByTestId('tag-photo')).toContainText('Não achei o preço', { timeout: 30_000 });

  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});
