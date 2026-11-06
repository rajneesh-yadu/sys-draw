import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { appAlias } from './app-alias.ts';

const appsDir = fileURLToPath(new URL('..', import.meta.url));

/** The host serves every app on one origin: /sysdraw, /javalab (SPA fallback to index.html). */
export default defineConfig({
  plugins: [appAlias(appsDir), react(), tailwindcss()],
  worker: { format: 'es', plugins: () => [appAlias(appsDir)] },
  // SysDraw's ELK auto-layout chunk is ~1.4 MB (lazy); keep warnings for anything bigger.
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['src/**/*.test.ts'],
  },
});
