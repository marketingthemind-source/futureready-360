import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: './',
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  define: mode === 'preview' ? { 'import.meta.env.VITE_BACKEND': JSON.stringify('preview') } : {},
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist', target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  worker: { format: 'es' },
  server: { proxy: { '/api': 'http://localhost:8787' } },
}));
