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
        codeSplitting: {
          // A group takes the dependencies of its modules as well, and the
          // first one that wants a module gets it. So `vendor` comes first:
          // the helper of every lazy page is in it. In the pixi chunk it made
          // the landing load the whole engine.
          groups: [
            {
              name: 'vendor',
              test: /vite\/preload-helper|[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              priority: 1,
            },
            { name: 'pixi', test: /[\\/]node_modules[\\/].*pixi/ },
            {
              name: 'state',
              test: /[\\/]node_modules[\\/](@reduxjs|@tanstack[\\/]react-query)[\\/]/,
            },
            { name: 'i18n', test: /[\\/]node_modules[\\/].*i18next/ },
            { name: 'utils', test: /[\\/]node_modules[\\/]socket\.io-client/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
});
