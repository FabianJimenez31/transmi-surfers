import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5179 },
  preview: { port: 5180 },
  build: { target: 'es2022', chunkSizeWarningLimit: 3200, assetsInlineLimit: 0 },
  test: { include: ['tests/unit/**/*.test.ts'] },
} as never);
