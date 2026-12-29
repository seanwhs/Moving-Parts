import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Base path is configurable at build time so the same code serves:
 *   - a custom domain or user page:  VITE_BASE_PATH unset or "/"
 *   - a project page on GitHub Pages: VITE_BASE_PATH=/moving-parts
 */
const raw = (process.env.VITE_BASE_PATH ?? '').trim();
const base = !raw || raw === '/' ? '/' : `/${raw.replace(/^\/+|\/+$/g, '')}/`;

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2020',
    // Keep the initial payload lean; lesson data and syntax highlighting are lazy.
    chunkSizeWarningLimit: 700,
  },
});
