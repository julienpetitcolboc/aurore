import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node24',
  platform: 'node',
  clean: true,
  // The shared package is TypeScript source: bundle it.
  noExternal: ['@fitness-coach/shared'],
});
