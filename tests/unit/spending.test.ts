// Quanto a casa gastou por mês e quais preços mais mudaram.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { monthlySpending, priceChanges } from '../../src/domain/spending';
import type { Price } from '../../src/domain/types';

let n = 0;
const price = (itemName: string, cents: number, happenedOn: string, more: Partial<Price> = {}): Price => ({
  id: `p${++n}`,
  changedAt: `${happenedOn}T12:00:${String(n % 60).padStart(2, '0')}Z`,
  deletedAt: null,
  itemId: null,
  itemName,
  productId: null,
  marketId: 'm1',
  cents,
  per: 'un',
  quantity: 1,
  kind: 'bought',
  happenedOn,
  expiresOn: null,
  purchaseId: `c-${happenedOn}`,
  ...more,
});

test('soma as compras finalizadas em cada um dos últimos meses, contando os vazios', () => {
  const months = monthlySpending(
    [
      price('Arroz', 2790, '2026-12-05', { quantity: 2 }),
      price('Café', 1890, '2026-12-05'),
      price('Leite', 500, '2026-12-20'),
      price('Feijão', 900, '2026-10-31'),
      price('Antigo', 9999, '2026-06-30'),
      price('No carrinho', 100, '2026-12-27', { kind: 'cart', purchaseId: null }),
      price('Anotado', 100, '2026-12-27', { kind: 'seen', purchaseId: null }),
      price('Excluído', 100, '2026-12-27', { deletedAt: '2026-12-27T00:00:00Z' }),
    ],
    '2026-12-27',
  );
  assert.deepEqual(
    months.map((m) => [m.month, m.cents]),
    [
      ['2026-07', 0],
      ['2026-08', 0],
      ['2026-09', 0],
      ['2026-10', 900],
      ['2026-11', 0],
      ['2026-12', 7970],
    ],
  );
  assert.deepEqual(
    months.at(-1)!.purchases.map((p) => [p.happenedOn, p.total, p.count]),
    [
      ['2026-12-20', 500, 1],
      ['2026-12-05', 7470, 2],
    ],
  );
});

test('a virada do ano não mistura os meses', () => {
  const months = monthlySpending([price('Arroz', 100, '2025-12-10')], '2027-02-01');
  assert.deepEqual(
    months.map((m) => m.month),
    ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02'],
  );
  assert.equal(
    months.reduce((sum, m) => sum + m.cents, 0),
    0,
  );
});

test('compara o último preço com o anterior do mesmo produto no mesmo mercado', () => {
  const changes = priceChanges(
    [
      price('Café', 1000, '2026-11-01'),
      price('Café', 1500, '2026-12-01'),
      // Outro mercado não serve de comparação.
      price('Café', 100, '2026-10-01', { marketId: 'm2' }),
      price('Leite', 500, '2026-11-15'),
      price('Leite', 450, '2026-12-10'),
      // Sem mudança, um registro só, dois no mesmo dia e mudança velha ficam de fora.
      price('Arroz', 2000, '2026-11-01'),
      price('Arroz', 2000, '2026-12-01'),
      price('Sal', 300, '2026-12-01'),
      price('Óleo', 700, '2026-12-01'),
      price('Óleo', 900, '2026-12-01'),
      price('Açúcar', 400, '2026-05-01'),
      price('Açúcar', 800, '2026-06-01'),
    ],
    [],
    '2026-12-27',
  );
  assert.deepEqual(
    changes.map((c) => [c.name, c.before.cents, c.now.cents, c.percent]),
    [
      ['Café', 1000, 1500, 50],
      ['Leite', 500, 450, -10],
    ],
  );
});
