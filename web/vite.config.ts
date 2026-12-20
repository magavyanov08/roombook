import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET;
  if (!target && command === 'serve' && mode !== 'test') throw new Error('Задайте API_PROXY_TARGET в web/.env (см. web/.env.example)');
  return {
    base: '/',
    plugins: [react()],
    server: {
      proxy: {
        '/api': { target: target ?? '', changeOrigin: false },
      },
    },
    test: {
      environment: 'jsdom',
      restoreMocks: true,
    },
    preview: {
      proxy: {
        '/api': { target: target ?? '', changeOrigin: false },
      },
    },
  };
});
