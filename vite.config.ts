import { copyFileSync, mkdirSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/** O leitor de etiquetas é servido pelo próprio app: nada vem de outro site. */
const ocrFiles = () => ({
  name: 'leitor-de-etiquetas',
  buildStart() {
    mkdirSync('public/ocr/v7', { recursive: true });
    for (const file of [
      'tesseract.js/dist/worker.min.js',
      'tesseract.js-core/tesseract-core-lstm.wasm.js',
      'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
      'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
      '@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz',
    ])
      copyFileSync(`node_modules/${file}`, `public/ocr/v7/${file.split('/').pop()}`);
  },
});

export default defineConfig({
  plugins: [
    ocrFiles(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        id: '/',
        name: 'Listaí',
        short_name: 'Listaí',
        description: 'Despensa e lista de compras da casa.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F1F2EA',
        theme_color: '#F1F2EA',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
        // Atalhos ao segurar o ícone do app no celular.
        shortcuts: [
          { name: 'Lista de compras', short_name: 'Lista', url: '/lista' },
          { name: 'Escanear no mercado', short_name: 'Escanear', url: '/mercado' },
          { name: 'Novo item', url: '/novo' },
        ].map((s) => ({
          ...s,
          icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
        })),
      },
      // Guarda o app inteiro para abrir sem internet. Os dados do Supabase não entram no cache.
      // O .wasm é o motor do leitor de código de barras, necessário no iPhone sem internet.
      // O leitor de etiquetas (5 MB) só é baixado por quem usa, e depois funciona sem internet.
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,wasm}'],
        globIgnores: ['ocr/**'],
        runtimeCaching: [
          {
            urlPattern: /\/ocr\//,
            handler: 'CacheFirst' as const,
            options: { cacheName: 'leitor-etiquetas' },
          },
        ],
      },
    }),
  ],
  build: {
    // Fontes viram arquivos: embutidas como "data:", a política de segurança (vercel.json) as bloqueia.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'supabase', test: /node_modules[\\/]@supabase/ },
            // Carregado só quando o leitor é aberto.
            { name: 'leitor', test: /node_modules[\\/](barcode-detector|zxing-wasm)[\\/](?!.*\.wasm)/ },
            {
              name: 'etiqueta',
              test: /node_modules[\\/](tesseract\.js|bmp-js|is-url|zlibjs|wasm-feature-detect|regenerator-runtime|idb-keyval)[\\/]/,
            },
            { name: 'vendor', test: /node_modules/ },
          ],
        },
      },
    },
  },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
