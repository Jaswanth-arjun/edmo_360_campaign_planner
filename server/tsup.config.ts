import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node20',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  // Bundle the shared workspace source into the server output so production
  // runs do not depend on TypeScript files outside the package.
  noExternal: ['@edmo/shared'],
});
