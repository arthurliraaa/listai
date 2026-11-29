import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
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
      },
      // Guarda o app inteiro para abrir sem internet. Os dados do Supabase não entram no cache.
      // O .wasm é o motor do leitor de código de barras, necessário no iPhone sem internet.
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg,wasm}'] },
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
            { name: 'vendor', test: /node_modules/ },
          ],
        },
      },
    },
  },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
