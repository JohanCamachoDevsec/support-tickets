import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
    env: {
      JWT_SECRET: 'test-secret',
      FRONTEND_URL: 'http://localhost:5173',
    },
  },
});
