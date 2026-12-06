import { defineConfig } from 'vitest/config';

// Pure logic (formulas, rollups): no browser needed.
export default defineConfig({
  test: {
    include: ['src/__tests__/**/*.unit.spec.ts'],
    restoreMocks: true,
  },
});
