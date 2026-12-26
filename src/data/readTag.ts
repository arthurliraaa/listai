// Lê o texto de uma foto no próprio aparelho (Tesseract). A foto não é enviada a lugar nenhum.
// Os arquivos do leitor vêm do próprio app (ver vite.config.ts) e ficam guardados depois do primeiro uso.
import type { TagLine } from '../domain/priceTag';

const FILES = '/ocr/v7';
const LONGEST_SIDE = 1600;

/** Fotos de celular são grandes demais: reduzir deixa a leitura mais rápida sem perder o preço. */
async function shrink(photo: Blob) {
  const bitmap = await createImageBitmap(photo, { imageOrientation: 'from-image' });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.filter = 'grayscale(1)';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export async function readTag(photo: Blob): Promise<TagLine[]> {
  const image = await shrink(photo);
  const { createWorker, PSM } = await import('tesseract.js');
  const worker = await createWorker('por', 1, {
    workerPath: `${FILES}/worker.min.js`,
    corePath: FILES,
    langPath: FILES,
    workerBlobURL: false,
    errorHandler: () => {},
  });
  try {
    // Etiqueta tem textos soltos e de tamanhos diferentes, não um parágrafo.
    // A resolução informada evita que o leitor a estime a cada foto e reclame no console.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, user_defined_dpi: '300' });
    const { data } = await worker.recognize(image, {}, { blocks: true });
    return (data.blocks ?? [])
      .flatMap((block) => block.paragraphs.flatMap((p) => p.lines))
      .map((line) => ({ text: line.text.trim(), height: line.bbox.y1 - line.bbox.y0 }));
  } finally {
    await worker.terminate();
  }
}
