import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Unit and component tests (jsdom). End-to-end tests live in tests/e2e and run with Playwright.
export default defineConfig({

  resolve: {
    alias: {
      '@primary': r('./apps/web/src/modules/student/primary'),
      '@als/api-client': r('./packages/api-client/src/index.ts'),
      '@als/shared-types': r('./packages/shared-types/src/index.ts'),
      '@': r('./apps/web/src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/unit/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'apps/web/src/**/*.test.{ts,tsx}', 'packages/*/src/**/*.test.ts'],
    css: false,
  },
});
