import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Stub the persistence layer: every login attempt hits an unknown email (401).
vi.mock('../src/config/database.js', () => ({
  AppDataSource: {
    getRepository: () => ({
      createQueryBuilder: () => ({
        addSelect() {
          return this;
        },
        where() {
          return this;
        },
        getOne: async () => null,
      }),
    }),
  },
}));

const { createApp } = await import('../src/app.js');
const { LOGIN_MAX_ATTEMPTS } = await import('../src/middlewares/RateLimit.js');

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('POST /api/auth/login rate limit', () => {
  it(`returns 429 in the standard error format after ${LOGIN_MAX_ATTEMPTS} attempts`, async () => {
    const app = createApp();
    const attempt = () =>
      request(app).post('/api/auth/login').send({ email: 'x@example.com', password: 'nope' });

    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i++) {
      expect((await attempt()).status).toBe(401);
    }

    const res = await attempt();

    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({
      success: false,
      code: 'TOO_MANY_REQUESTS',
      message: expect.any(String),
      timestamp: expect.any(String),
    });
    expect(res.headers['ratelimit-policy']).toBeDefined();
  });
});
