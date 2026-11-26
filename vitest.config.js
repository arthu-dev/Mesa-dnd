import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { exclude: ['node_modules/**', process.env.E2E ? 'none' : 'tests/e2e/**'], testTimeout: 30000, hookTimeout: 30000, fileParallelism: !process.env.E2E },
});
