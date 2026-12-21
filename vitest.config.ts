import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const SOURCE = fileURLToPath(new URL('src/index.ts', import.meta.url));

// `--mode dist` points imports of the package entry at the ESM build, and
// `--mode dist-cjs` at the CommonJS build, so a broken build fails the tests.
function useDist(build: string) {
  const target = fileURLToPath(new URL(build, import.meta.url));
  return {
    name: 'use-dist',
    enforce: 'pre' as const,
    resolveId: (source: string, importer?: string) =>
      importer !== undefined && resolve(dirname(importer), source) === SOURCE
        ? target
        : null,
  };
}

export default defineConfig(({ mode }) => ({
  plugins: mode.startsWith('dist')
    ? [useDist(mode === 'dist-cjs' ? 'dist/index.cjs' : 'dist/index.js')]
    : [],
  // The type tests import the package by name, and must not need a build.
  resolve: { alias: { morphel: SOURCE } },
  test: {
    environment: 'jsdom',
    globals: true,
    // Off by default so `npm test` stays fast; `npm run test:types` runs them.
    typecheck: { include: ['test/**/*.test-d.ts'] },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
}));
