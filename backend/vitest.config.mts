import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    fileParallelism: false,
    env: {
      // These tests EMPTY this database. Never point it at real data.
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgresql://stockflow:stockflow@localhost:5433/stockflow_test',
      JWT_ACCESS_SECRET: 'test-access-secret-123',
      JWT_REFRESH_SECRET: 'test-refresh-secret-123',
      FRONTEND_URL: 'http://localhost:3000',
      REDIS_URL: '',
      AI_API_KEY: '',
      STORE_BUSINESS_SLUG: '',
    },
  },
});
