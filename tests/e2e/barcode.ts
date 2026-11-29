// Desenha um código EAN-13 de verdade, para o leitor do app decodificar.
import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

const LEFT = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];
const invert = (bits: string) => [...bits].map((b) => (b === '1' ? '0' : '1')).join('');

/** 95 módulos: '1' é barra preta. */
function modules(code: string) {
  const digits = [...code].map(Number);
  const parity = PARITY[digits[0]!]!;
  const left = digits
    .slice(1, 7)
    .map((d, i) => (parity[i] === 'L' ? LEFT[d]! : [...invert(LEFT[d]!)].reverse().join('')))
    .join('');
  const right = digits
    .slice(7)
    .map((d) => invert(LEFT[d]!))
    .join('');
  return `101${left}01010${right}101`;
}

export async function barcodePhoto(page: Page, code: string) {
  const url = await page.evaluate((bits) => {
    const canvas = document.createElement('canvas');
    canvas.width = bits.length * 4 + 80;
    canvas.height = 240;
    const paint = canvas.getContext('2d')!;
    paint.fillStyle = '#fff';
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.fillStyle = '#000';
    [...bits].forEach((bit, i) => bit === '1' && paint.fillRect(40 + i * 4, 20, 4, 200));
    return canvas.toDataURL('image/png');
  }, modules(code));
  return { name: 'codigo.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1]!, 'base64') };
}

/** Vídeo (Y4M) com o código parado, para servir de câmera falsa do Chrome. */
export function barcodeVideo(path: string, code: string) {
  const [width, height, unit] = [640, 480, 4];
  const bits = modules(code);
  const left = (width - bits.length * unit) / 2;
  const light = Buffer.alloc(width * height, 235);
  for (let y = 140; y < 340; y++)
    for (let x = 0; x < bits.length * unit; x++)
      if (bits[Math.floor(x / unit)] === '1') light[y * width + Math.floor(left) + x] = 16;
  const gray = Buffer.alloc((width * height) / 2, 128);
  const frame = Buffer.concat([Buffer.from('FRAME\n'), light, gray]);
  const header = Buffer.from(`YUV4MPEG2 W${width} H${height} F15:1 Ip A1:1 C420jpeg\n`);
  writeFileSync(path, Buffer.concat([header, ...Array<Buffer>(15).fill(frame)]));
}
