// O que o app entende do texto lido numa etiqueta de prateleira.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { tagPrices } from '../../src/domain/priceTag';

/** Cada linha com a altura das letras: o preço costuma ser o maior texto da etiqueta. */
const read = (...lines: [string, number][]) =>
  tagPrices(lines.map(([text, height]) => ({ text, height }))).map((p) => [p.cents, p.per]);

test('pega o preço e ignora nome, tamanho, código e data', () => {
  assert.deepEqual(
    read(['ARROZ TIO JOÃO 5 KG', 30], ['R$ 27,90', 90], ['7893500018452', 14], ['26/12/2026', 14]),
    [[2790, 'un']],
  );
  assert.deepEqual(read(['REFRIGERANTE 1,5 L', 30], ['LEITE 2,5% 500,0 ML', 20]), []);
});

test('o maior texto vem primeiro, sem repetir valores', () => {
  assert.deepEqual(
    read(
      ['CAFE 500G  R$ 37,80/kg', 16],
      ['R$ 18,90', 80],
      ['atacado a partir de 3 un R$ 17,50', 24],
      ['18,90', 12],
    ),
    [
      [1890, 'un'],
      [1750, 'un'],
      [3780, 'kg'],
    ],
  );
});

test('reconhece preço por quilo e ignora o preço por litro de referência', () => {
  assert.deepEqual(read(['BANANA PRATA', 30], ['6,49 /kg', 80]), [[649, 'kg']]);
  assert.deepEqual(read(['ACEM BOVINO  PREÇO POR KG', 24], ['32,90', 80]), [[3290, 'kg']]);
  assert.deepEqual(read(['R$ 4,29', 80], ['R$ 8,58/L', 16], ['R$ 1,20 / 100g', 16]), [[429, 'un']]);
});

test('aceita os tropeços comuns da leitura', () => {
  assert.deepEqual(read(['R$4 ,29', 80]), [[429, 'un']]);
  assert.deepEqual(read(['RS 12, 99', 80]), [[1299, 'un']]);
  assert.deepEqual(read(['R$ 1.234,56', 80]), [[123456, 'un']]);
  assert.deepEqual(read(['8.99', 80]), [[899, 'un']]);
  assert.deepEqual(read(['0,00', 80], ['abc', 80], ['429', 80]), []);
});

// Visto na leitura de verdade: a barra de "/kg" e de "/L" sai como "I", "l" ou "|".
test('a barra lida como letra continua valendo', () => {
  assert.deepEqual(read(['6,49 Ikg', 80]), [[649, 'kg']]);
  assert.deepEqual(read(['32,90', 80], ['|kg', 30]), [[3290, 'kg']]);
  assert.deepEqual(read(['R$ 4,29', 80], ['R$ 8,58IL', 16]), [[429, 'un']]);
});
