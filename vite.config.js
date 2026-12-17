import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    // Browser dev only: NOAA sends no CORS headers. The desktop/Android apps fetch natively.
    proxy: {
      '/noaa': { target: 'https://rapidrefresh.noaa.gov', changeOrigin: true, rewrite: p => p.replace(/^\/noaa/, '/hrrr/MPAS') },
    },
  },
  build: { outDir: 'dist', target: 'es2020' },
});
