import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Do not walk up to unrelated PostCSS configs outside the repo (server tests don't process CSS).
  css: { postcss: { plugins: [] } },
  test: {
    environment: 'node',
    globalSetup: ['./tests/global-setup.ts'],
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    include: ['tests/**/*.test.ts'],
  },
});
