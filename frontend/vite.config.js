import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Todo pedido que empiece con /api se reenvía al backend
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});