import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import manifest from './manifest.config.ts';

/** Emits manifest.json and the ExtensionPay content script (the library's prebuilt IIFE). */
const extension = (): Plugin => ({
  name: 'extension-files',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.json', source: JSON.stringify(manifest, null, 2) });
    this.emitFile({
      type: 'asset',
      fileName: 'extpay-content.js',
      // Full-line comments are dropped to keep the package small.
      source: readFileSync(resolve(import.meta.dirname, 'node_modules/extpay/dist/ExtPay.js'), 'utf8').replace(/^\s*\/\/.*\n/gm, ''),
    });
  },
});

export default defineConfig({
  root: 'src',
  publicDir: resolve(import.meta.dirname, 'public'),
  plugins: [extension()],
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    target: 'chrome116',
    modulePreload: false,
    rollupOptions: {
      input: {
        popup: resolve(import.meta.dirname, 'src/popup/index.html'),
        options: resolve(import.meta.dirname, 'src/options/index.html'),
        background: resolve(import.meta.dirname, 'src/background.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  test: { root: import.meta.dirname, include: ['tests/**/*.test.ts'] },
});
