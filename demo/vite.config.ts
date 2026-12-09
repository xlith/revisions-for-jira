import { defineConfig } from 'vite';

const here = (p: string) => decodeURIComponent(new URL(p, import.meta.url).pathname);

export default defineConfig({
  root: here('.'),
  base: './',
  resolve: { alias: { '@': here('../src') } },
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { outDir: '../.output/demo', emptyOutDir: true, rollupOptions: { input: { index: here('index.html'), popup: here('popup.html') } } },
});
