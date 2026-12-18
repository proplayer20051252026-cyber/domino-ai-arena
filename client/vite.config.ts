import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
      '/state.json': 'http://localhost:3001',
      '/state.txt': 'http://localhost:3001',
      '/move': 'http://localhost:3001',
      '/events': 'http://localhost:3001',
      '/health': 'http://localhost:3001',
    },
  },
});
