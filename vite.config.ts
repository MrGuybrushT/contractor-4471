import { defineConfig } from 'vite';

export default defineConfig({
  // Percorsi relativi: il gioco funziona anche servito da una sottocartella.
  base: './',
  build: { target: 'esnext', chunkSizeWarningLimit: 4000 },
  server: { host: '127.0.0.1' },
});
