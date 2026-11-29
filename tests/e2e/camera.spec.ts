// Leitura ao vivo: o Chrome recebe como câmera um vídeo com um código de barras.
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { barcodeVideo } from './barcode';
import { sees, shot, watchErrors, withSecurityPolicy } from './helpers';

const video = join(tmpdir(), 'listai-codigo.y4m');

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      `--use-file-for-fake-video-capture=${video}`,
    ],
  },
});
test.beforeAll(() => barcodeVideo(video, '7891000100103'));

test('a câmera lê o código, e não relê o mesmo produto logo depois', async ({ page, context, baseURL }) => {
  const errors = watchErrors(page);
  await withSecurityPolicy(context, baseURL!);
  await context.route('https://world.openfoodfacts.org/**', (route) =>
    route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }),
  );
  await page.addInitScript(() => localStorage.setItem('feira.backend', 'local'));
  await page.goto('/mercado');
  await page.getByLabel('Nome do mercado').fill('Mercado A');
  await page.getByRole('button', { name: 'Salvar mercado' }).click();
  await expect(page).toHaveURL(/codigo=7891000100103/, { timeout: 15_000 });
  await sees(page, 'Produto novo');
  await shot(page, '35-camera');

  await page.getByLabel('Tipo (como aparece na lista)').fill('Leite condensado');
  await page.getByLabel('Preço de cada (R$)').fill('7,90');
  await page.getByRole('button', { name: 'Adicionar ao carrinho · Mercado A' }).click();
  // A câmera continua vendo o mesmo código: o leitor fica aberto, esperando outro produto.
  const video = page.getByLabel('Imagem da câmera');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(2);
  await expect(page).toHaveURL(/\/mercado$/);
  expect(errors.filter((e) => !e.includes('404'))).toEqual([]);
});
