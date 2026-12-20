import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  server: {
    port: 5199,
    proxy: { '/api': { target: 'http://localhost:8799', changeOrigin: true } },
  },
  build: { outDir: 'dist' },
});
