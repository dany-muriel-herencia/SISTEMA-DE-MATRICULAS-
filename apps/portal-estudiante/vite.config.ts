import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
<<<<<<< HEAD
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api/schedule': {
        target: 'http://127.0.0.1:3004',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/schedule/, ''),
      },
      '/api/constancia.php': {
        target: 'http://127.0.0.1',
        changeOrigin: true,
        rewrite: () => '/SISTEMA-DE-MATRICULAS-/backend/api/constancia.php',
      },
    },
  },
=======
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
>>>>>>> origin/main
});
