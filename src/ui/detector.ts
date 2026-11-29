// Leitor de código de barras. Usa o do próprio navegador quando existe (Android) e, nos outros
// (iPhone), o motor ZXing servido pelo próprio app, para funcionar sem internet.
import engine from 'zxing-wasm/reader/zxing_reader.wasm?url';

const FORMATS = ['ean_13', 'ean_8', 'upc_a'] as const;

export interface Detector {
  detect(source: HTMLVideoElement | ImageBitmap): Promise<{ rawValue: string }[]>;
}
interface NativeDetector {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
}

async function create(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
  if (Native) {
    const supported = await Native.getSupportedFormats().catch(() => [] as string[]);
    if (FORMATS.every((f) => supported.includes(f))) return new Native({ formats: [...FORMATS] });
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? engine : prefix + path),
    },
  });
  return new BarcodeDetector({ formats: [...FORMATS] });
}

let cached: Promise<Detector> | null = null;

export function loadDetector(): Promise<Detector> {
  // Se falhar (sem conexão na primeira vez), a próxima chamada tenta de novo.
  cached ??= create().catch((error: unknown) => {
    cached = null;
    throw error;
  });
  return cached;
}
