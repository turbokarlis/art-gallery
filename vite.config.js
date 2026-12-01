import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`          -> normale Website in dist/ (für das Hosting, mit Verwaltung unter /admin/)
// `npm run build:single`   -> das Museum in einer einzigen HTML-Datei (dist-single/), für schnelle Vorschauen
// `npm run build:preview`  -> der Editor im Probemodus in einer HTML-Datei (dist-preview/), zum Ausprobieren ohne Server
export default defineConfig(({ mode }) => {
  const single = mode === 'single' || mode === 'preview';
  return {
    base: './',
    plugins: single ? [viteSingleFile()] : [],
    build: {
      outDir: mode === 'single' ? 'dist-single' : mode === 'preview' ? 'dist-preview' : 'dist',
      rollupOptions: mode === 'single' ? {} : mode === 'preview'
        ? { input: resolve(import.meta.dirname, 'preview.html') }
        : {
          input: {
            main: resolve(import.meta.dirname, 'index.html'),
            admin: resolve(import.meta.dirname, 'admin/index.html'),
          },
        },
    },
  };
});
