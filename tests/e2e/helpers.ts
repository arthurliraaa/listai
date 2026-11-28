import { mkdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

const SHOTS = process.env.SHOTS;

export async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, animations: 'disabled' });
}

/** Guarda erros de JavaScript e do console; cada teste confere no final. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

export const inDays = (days: number) => {
  const date = new Date(Date.now() + days * 86_400_000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** Navega pela barra inferior, sem recarregar a página. */
export async function openTab(page: Page, name: 'Início' | 'Despensa' | 'Adicionar item' | 'Lista' | 'Casa') {
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await nav.getByRole('link', { name: new RegExp(`^${name}`) }).click();
}

export const sees = (page: Page, text: string) => expect(page.getByText(text).first()).toBeVisible();
