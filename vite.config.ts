import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// `base: './'` permite que la aplicación funcione publicada en cualquier URL:
// - En la raíz de un dominio en Vercel (https://navidad-familiar.vercel.app/)
// - En una subruta de GitHub Pages (https://tu-usuario.github.io/intercambio-casa-2026/)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
  },
});
