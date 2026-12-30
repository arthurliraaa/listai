import assert from 'node:assert/strict';
import { test } from 'vitest';
import { guess, artFor } from '../../src/domain/catalog';
import { isoDate, isValidDate, daysBetween, longDate, greeting } from '../../src/domain/dates';
import * as it from '../../src/domain/items';
import { createEvent, undoEvent, monthSummary } from '../../src/domain/events';

const NOW = Date.parse('2026-11-28T15:00:00Z');
const make = (name: string, extra: it.ItemInput = {}) =>
  it.createItem({ name, ...extra }, { id: name, now: NOW });

test('sugere setor e lugar pelo nome, com ou sem acento e no plural', () => {
  assert.equal(guess('Molho de tomate')?.sector, 'molhos');
  assert.equal(guess('Tomates')?.sector, 'hortifruti');
  assert.equal(guess('Pão de queijo')?.sector, 'congelados');
  assert.equal(guess('PÃES')?.sector, 'padaria');
  assert.equal(guess('Creme de leite')?.sector, 'mercearia');
  assert.equal(guess('Leite integral')?.sector, 'frios');
  assert.equal(guess('Creme dental')?.sector, 'higiene');
  assert.equal(guess('Água sanitária')?.sector, 'limpeza');
  assert.equal(guess('Flocão de milho')?.sector, 'mercearia');
  assert.equal(guess('Sal')?.location, 'armario');
  assert.equal(guess('Salsicha')?.sector, 'frios');
  assert.equal(guess('Papelão'), null);
  assert.equal(artFor({ name: 'coisa nova', sector: 'limpeza' }), 'detergente');
  assert.equal(artFor({ name: 'coisa nova', sector: 'pet' }), 'pote');
});

test('datas de calendário', () => {
  assert.equal(isoDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.ok(isValidDate('2028-02-29'));
  assert.ok(!isValidDate('2026-02-29'));
  assert.ok(!isValidDate('28/11/2026'));
  assert.equal(daysBetween('2026-11-28', '2026-12-01'), 3);
  assert.equal(longDate(new Date(2026, 10, 28)), 'Sábado, 28 de novembro');
  assert.equal(greeting(9), 'Bom dia');
  assert.equal(greeting(12), 'Boa tarde');
  assert.equal(greeting(2), 'Boa noite');
});

test('cadastro valida e normaliza', () => {
  const item = make('  Arroz   branco ', { quantity: '1,5', unit: 'kg', brand: ' ' });
  assert.equal(item.name, 'Arroz branco');
  assert.equal(item.quantity, 1.5);
  assert.equal(item.brand, null);
  assert.equal(make('Sal', { quantity: '', unit: 'kg' }).unit, null);
  assert.throws(() => make('   '), /nome/);
  assert.throws(() => make('x'.repeat(61)), /60/);
  assert.throws(() => make('A', { quantity: '-1' }), /Quantidade/);
  assert.throws(() => make('A', { quantity: '1.2.3' }), /Quantidade/);
  assert.throws(() => make('A', { expiresOn: '2026-13-01' }), /validade/);
  assert.throws(() => make('A', { sector: 'outro' as never }), /setor/);
});

test('o que acaba entra na lista e perde quantidade e validade', () => {
  const item = make('Leite', { quantity: 2, unit: 'un', expiresOn: '2026-12-10' });
  assert.ok(!it.isOnList(item));
  const low = it.setStatus(item, 'acabando', NOW);
  assert.ok(it.isOnList(low));
  assert.equal(low.quantity, 2);
  const gone = it.setStatus(low, 'falta', NOW);
  assert.equal(gone.quantity, null);
  assert.equal(gone.expiresOn, null);
  assert.ok(gone.changedAt > low.changedAt, 'cada mudança tem carimbo mais novo, mesmo no mesmo instante');
});

test('item que tem em casa pode entrar na lista e ser marcado', () => {
  const wanted = it.toggleOnList(make('Café'), true, NOW);
  assert.ok(it.isOnList(wanted));
  assert.ok(it.setChecked(wanted, true, NOW).checked);
  assert.ok(!it.setChecked(make('Café'), true, NOW).checked, 'fora da lista não fica marcado');
});

test('finalizar a compra guarda só o que está no carrinho', () => {
  const bought = it.setChecked(make('Feijão', { status: 'falta' }), true, NOW);
  const left = make('Óleo', { status: 'falta' });
  const changed = it.finishPurchase([bought, left, make('Sal')], NOW);
  assert.deepEqual(
    changed.map((i) => [i.name, i.status, i.checked]),
    [['Feijão', 'tem', false]],
  );
});

test('usar desconta uma unidade; o último acaba', () => {
  const yogurt = make('Iogurte', { quantity: 2, unit: 'pote' });
  assert.equal(it.consumeLabel(yogurt), 'Usei 1 pote');
  const one = it.consumeOne(yogurt, NOW);
  assert.equal(one.quantity, 1);
  assert.equal(it.consumeLabel(one), 'Acabou');
  assert.equal(it.consumeOne(one, NOW).status, 'falta');
  assert.equal(it.consumeLabel(make('Farinha', { quantity: 500, unit: 'g' })), 'Acabou');
});

test('validade: níveis, textos e o que usar primeiro', () => {
  const today = '2026-11-28';
  const at = (date: string) => it.expiryInfo(make('X', { expiresOn: date }), today)!;
  assert.deepEqual([at('2026-11-27').level, at('2026-11-27').long], ['vencido', 'Venceu ontem']);
  assert.deepEqual([at('2026-11-28').level, at('2026-11-28').short], ['urgente', 'Hoje']);
  assert.equal(at('2026-11-30').long, 'Vence em 2 dias');
  assert.equal(at('2026-12-05').level, 'perto');
  assert.equal(at('2026-12-06').level, 'ok');
  assert.equal(at('2027-03-01').short, '01/03');
  const items = [
    make('B', { expiresOn: '2026-12-03' }),
    make('A', { expiresOn: '2026-11-29' }),
    make('C', { expiresOn: '2027-01-01' }),
    it.setStatus(make('D', { expiresOn: '2026-11-28' }), 'falta', NOW),
    it.remove(make('E', { expiresOn: '2026-11-28' }), NOW),
  ];
  assert.deepEqual(
    it.expiryAlerts(items, today).map((i) => i.name),
    ['A', 'B'],
  );
});

test('filtros, contagens, grupos e busca por nome', () => {
  const items = [
    make('Maçã', { sector: 'hortifruti', location: 'fruteira' }),
    make('Arroz', { status: 'falta' }),
    make('Açúcar', { status: 'acabando' }),
    it.remove(make('Velho'), NOW),
  ];
  assert.deepEqual(it.counts(items), { total: 3, acabando: 1, falta: 1, onList: 2 });
  assert.deepEqual(
    it.filterItems(items, { query: 'maca' }).map((i) => i.name),
    ['Maçã'],
  );
  assert.deepEqual(
    it.filterItems(items, { status: 'repor' }).map((i) => i.name),
    ['Açúcar', 'Arroz'],
  );
  assert.deepEqual(
    it.filterItems(items, { location: 'fruteira' }).map((i) => i.name),
    ['Maçã'],
  );
  assert.deepEqual(
    it.groupBySector(it.alive(items)).map((g) => g.sector),
    ['hortifruti', 'mercearia'],
  );
  assert.equal(it.findByName(items, ' acucar ')?.name, 'Açúcar');
  assert.equal(it.findByName(items, 'velho'), null);
});

test('quantidade com plural', () => {
  assert.equal(it.formatQuantity(3, 'pote'), '3 potes');
  assert.equal(it.formatQuantity(1, 'caixa'), '1 caixa');
  assert.equal(it.formatQuantity(1.5, 'kg'), '1,5 kg');
  assert.equal(it.formatQuantity(null, 'kg'), '');
});

test('desperdício do mês ignora o que foi desfeito', () => {
  const item = make('Tomate');
  const e = createEvent(item, 'wasted', { id: '1', today: '2026-11-02', now: NOW });
  const old = createEvent(item, 'wasted', { id: '2', today: '2026-10-31', now: NOW });
  const used = createEvent(item, 'used', { id: '3', today: '2026-11-28', now: NOW });
  assert.deepEqual(monthSummary([e, old, used], '2026-11-28'), {
    used: 1,
    wasted: 1,
    cents: 0,
    unpriced: 1,
  });
  assert.equal(monthSummary([undoEvent(e, NOW), old], '2026-11-28').wasted, 0);
});

test('alerta de validade é opcional e cada item escolhe a antecedência', () => {
  const today = '2026-11-28';
  const expiresOn = '2026-12-18'; // daqui a 20 dias
  const standard = make('Padrão', { expiresOn });
  assert.equal(standard.alertDays, it.DEFAULT_ALERT_DAYS);
  const early = make('Cedo', { expiresOn, alertDays: 30 });
  const off = make('Mudo', { expiresOn: '2026-11-29', alertDays: null });
  const sameDay = make('No dia', { expiresOn: today, alertDays: 0 });
  const tomorrow = make('Amanhã', { expiresOn: '2026-11-29', alertDays: 0 });
  assert.deepEqual(
    it.expiryAlerts([standard, early, off, sameDay, tomorrow], today).map((i) => i.name),
    ['No dia', 'Cedo'],
  );
  assert.equal(it.expiryInfo(early, today)?.level, 'perto');
  assert.equal(it.expiryInfo(off, today)?.level, 'ok');
  // Vencido continua visível mesmo sem alerta, mas não vira alerta.
  const spoiled = it.expiryInfo(make('Velho', { expiresOn: '2026-11-01', alertDays: null }), today);
  assert.deepEqual([spoiled?.level, spoiled?.alerting], ['vencido', false]);
  assert.throws(() => make('X', { alertDays: -1 }), /Alerta/);
  assert.throws(() => make('X', { alertDays: 400 }), /Alerta/);
});

test('a escolha do alerta continua depois de comprar de novo', () => {
  const item = make('Iogurte', { expiresOn: '2026-12-01', alertDays: 3 });
  const gone = it.setStatus(item, 'falta', NOW);
  assert.equal(gone.alertDays, 3);
  assert.equal(it.finishPurchase([it.setChecked(gone, true, NOW)], NOW)[0]?.alertDays, 3);
  assert.equal(it.alertLabel(null), 'Não avisar');
  assert.equal(it.alertLabel(10), '10 dias antes');
});
