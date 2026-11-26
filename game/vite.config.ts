import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the bundle works from the Android WebView asset loader.
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    target: 'es2020',
  },
  test: {
    environment: 'node',
    testTimeout: 600_000,
  },
} as any);
