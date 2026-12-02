import { defineConfig } from 'vitest/config';

// `base: './'` keeps the build portable: it can be dropped into any static host
// (GitHub Pages, S3, a subfolder on a shared host) without rewriting asset URLs.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 8192,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
