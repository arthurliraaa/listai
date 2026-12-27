import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createItem, remove, toggleOnList, type ItemInput } from '../../src/domain/items';
import { createPlan, planItem, repeatPlan } from '../../src/domain/plans';
import { listText } from '../../src/domain/share';
import { STARTER, suggest } from '../../src/domain/suggest';

const T0 = Date.UTC(2026, 11, 1);
let count = 0;
const newId = () => `id${++count}`;
const item = (input: ItemInput) => createItem(input, { id: newId(), now: T0 });

test('sugere da despensa e das compras, sem repetir o que já está na lista', () => {
  const items = [
    item({ name: 'Macarrão' }),
    item({ name: 'Maçã', status: 'falta' }),
    remove(item({ name: 'Manga' })),
  ];
  const bought = [
    { itemName: 'Manteiga da terra', deletedAt: null },
    { itemName: 'macarrao', deletedAt: null },
  ];
  const names = suggest(items, bought, 'ma', 10);
  assert.deepEqual(names.slice(0, 2), ['Macarrão', 'Manteiga da terra']);
  assert.ok(!names.includes('Maçã') && !names.includes('Manga'));
  assert.equal(new Set(names).size, names.length);
});

test('sugestões: começo de qualquer palavra, limite e texto vazio', () => {
  const items = [item({ name: 'Molho de tomate' })];
  // Quem começa pelo texto vem antes; a palavra do meio também vale.
  assert.deepEqual(suggest(items, [], 'toma'), ['Tomate', 'Molho de tomate']);
  assert.equal(suggest(items, [], 'a', 3).length, 3);
  assert.deepEqual(suggest(items, [], '  '), []);
});

test('itens iniciais têm nomes únicos', () => {
  assert.ok(STARTER.length >= 12);
  assert.equal(new Set(STARTER).size, STARTER.length);
});

test('texto da lista por setor, com quantidade ou anotação, sem o que já está no carrinho', () => {
  const rice = item({ name: 'Arroz', status: 'falta' });
  const milk = { ...toggleOnList(item({ name: 'Leite', sector: 'frios', quantity: '2' }), true) };
  const flour = { ...item({ name: 'Farinha', status: 'falta' }), listNote: 'Pão: 1 × 1 kg' };
  const done = { ...item({ name: 'Café', status: 'falta' }), checked: true };
  const text = listText([rice, milk, flour, done, item({ name: 'Sal' })]);
  assert.match(text, /^Lista de compras/);
  assert.match(text, /- Arroz\n/);
  assert.match(text, /- Leite\b/);
  assert.match(text, /- Farinha \(Pão: 1 × 1 kg\)/);
  assert.ok(!text.includes('Café') && !text.includes('Sal'));
});

test('repetir feira cria uma aberta com os mesmos itens', () => {
  const plan = {
    ...createPlan({ name: 'Feira do mês', limit: '150,00' }, { id: newId(), now: T0 }),
    doneOn: '2026-12-10',
    purchaseId: 'p1',
    forecastCents: 100,
  };
  const entries = [
    planItem(plan, '2 kg de arroz', { id: newId() }),
    remove(planItem(plan, 'café', { id: newId() })),
  ];
  const made = repeatPlan(plan, [plan], entries, newId);
  assert.equal(made.plan.name, 'Feira do mês');
  assert.equal(made.plan.limitCents, 15000);
  assert.deepEqual([made.plan.doneOn, made.plan.purchaseId, made.plan.forecastCents], [null, null, null]);
  assert.equal(made.entries.length, 1);
  assert.equal(made.entries[0]!.planId, made.plan.id);
  assert.notEqual(made.entries[0]!.id, entries[0]!.id);
  assert.throws(() => repeatPlan(plan, [plan, made.plan], entries, newId), /Já existe/);
});
