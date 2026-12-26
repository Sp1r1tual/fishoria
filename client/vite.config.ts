import { defineConfig } from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    license: { fileName: 'licenses.md' },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('pixi.js') || id.includes('@pixi')) {
              return 'pixi';
            }
            // Exact package names: a substring check for 'react' would also
            // pull react-markdown and friends into this eager chunk.
            if (
              /\/node_modules\/(react|react-dom|react-router|scheduler)\//.test(
                id,
              )
            ) {
              return 'vendor';
            }
            if (
              id.includes('@reduxjs') ||
              id.includes('@tanstack/react-query')
            ) {
              return 'state';
            }
            if (id.includes('i18next')) {
              return 'i18n';
            }
            if (id.includes('socket.io-client')) {
              return 'utils';
            }
          }
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
});
