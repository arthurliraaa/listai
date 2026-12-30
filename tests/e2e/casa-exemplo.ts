// Uma casa com despensa, dois mercados, preços e receitas, já salva no aparelho.
import type { Page } from '@playwright/test';
import { inDays } from './helpers';

const stamp = '2026-01-01T12:00:00.000Z';
const base = (id: string) => ({ id, changedAt: stamp, deletedAt: null });

/** Hoje, sem cair no mês anterior quando o teste roda no começo do mês. */
const thisMonth = () => inDays(0);

const item = (id: string, name: string, sector: string, more: object = {}) => ({
  ...base(id),
  name,
  sector,
  location: 'armario',
  status: 'tem',
  quantity: null,
  unit: null,
  expiresOn: null,
  alertDays: 7,
  brand: null,
  onList: false,
  checked: false,
  listNote: null,
  ...more,
});

let n = 0;
const price = (itemId: string, itemName: string, marketId: string, cents: number, more: object = {}) => ({
  ...base(`p${++n}`),
  itemId,
  itemName,
  productId: null,
  marketId,
  cents,
  per: 'un',
  quantity: 1,
  kind: 'seen',
  happenedOn: inDays(-10),
  expiresOn: null,
  purchaseId: null,
  ...more,
});

export function sampleHouse() {
  const records = {
    items: [
      item('arroz', 'Arroz', 'mercearia', { status: 'falta' }),
      item('cafe', 'Café', 'matinais', { status: 'falta' }),
      item('detergente', 'Detergente', 'limpeza', { status: 'falta' }),
      item('carne', 'Carne moída', 'acougue', { status: 'falta' }),
      item('leite', 'Leite', 'frios', {
        location: 'geladeira',
        quantity: 2,
        unit: 'caixa',
        expiresOn: inDays(2),
      }),
      item('ovo', 'Ovo', 'frios', { location: 'geladeira', quantity: 12, unit: 'un' }),
      item('banana', 'Banana', 'hortifruti', {
        location: 'fruteira',
        quantity: 5,
        unit: 'un',
        expiresOn: inDays(1),
      }),
      item('macarrao', 'Macarrão', 'mercearia', { quantity: 1, unit: 'kg' }),
      item('cebola', 'Cebola', 'hortifruti', { location: 'fruteira', quantity: 4, unit: 'un' }),
      item('queijo', 'Queijo', 'frios', { location: 'geladeira' }),
      item('iogurte', 'Iogurte', 'frios', { location: 'geladeira', quantity: 3, unit: 'un' }),
    ],
    markets: [
      { ...base('ma'), name: 'Mercado Bom', kind: 'loja' },
      { ...base('mb'), name: 'Atacadão', kind: 'loja' },
    ],
    prices: [
      price('arroz', 'Arroz', 'ma', 2890),
      price('arroz', 'Arroz', 'mb', 2490),
      price('cafe', 'Café', 'ma', 1890, { happenedOn: inDays(-60) }),
      price('cafe', 'Café', 'ma', 1790, { happenedOn: inDays(-30) }),
      price('cafe', 'Café', 'ma', 1850),
      price('cafe', 'Café', 'mb', 1590),
      price('detergente', 'Detergente', 'ma', 299),
      price('carne', 'Carne moída', 'ma', 3990, { per: 'kg' }),
      price('carne', 'Carne moída', 'mb', 3490, { per: 'kg' }),
      price('iogurte', 'Iogurte', 'ma', 450),
      ...(
        [
          ['carne', 'Carne moída', 3990, 3],
          ['arroz', 'Arroz', 2890, 2],
          ['leite', 'Leite', 599, 12],
          ['banana', 'Banana', 699, 2],
          ['detergente', 'Detergente', 299, 4],
        ] as const
      ).map(([id, name, cents, quantity]) =>
        price(id, name, 'ma', cents, {
          quantity,
          kind: 'bought',
          purchaseId: 'compra-1',
          happenedOn: thisMonth(),
          ...(id === 'carne' && { per: 'kg' }),
        }),
      ),
    ],
    recipes: [
      {
        ...base('panqueca'),
        name: 'Panqueca da vó',
        servings: '4 pessoas',
        ingredients: [
          { name: 'Leite', quantity: 300, unit: 'ml' },
          { name: 'Ovo', quantity: 2, unit: 'un' },
          { name: 'Farinha de trigo', quantity: 200, unit: 'g' },
        ],
        steps: 'Bata tudo e doure dos dois lados.',
      },
    ],
    events: [
      {
        ...base('e1'),
        itemId: 'iogurte',
        itemName: 'Iogurte',
        kind: 'wasted',
        happenedOn: thisMonth(),
      },
    ],
  };
  return Object.fromEntries(
    Object.entries(records).map(([name, list]) => [name, Object.fromEntries(list.map((r) => [r.id, r]))]),
  );
}

export const withSampleHouse = (page: Page) =>
  page.addInitScript((data) => {
    localStorage.setItem('feira.backend', 'local');
    localStorage.setItem('feira.mercado', localStorage.getItem('feira.mercado') ?? 'ma');
    if (!localStorage.getItem('feira.local')) localStorage.setItem('feira.local', data);
  }, JSON.stringify(sampleHouse()));
