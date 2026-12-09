import bcrypt from 'bcryptjs';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

// Stub the persistence layer so register and login can run without Postgres.
const storedUser = {
  id: 1,
  name: 'Ana Pérez',
  email: 'ana@example.com',
  role: 'CLIENT',
  password: await bcrypt.hash('correct-password', 4),
};

vi.mock('../src/config/database.js', () => ({
  AppDataSource: {
    getRepository: () => ({
      findOneBy: async () => null,
      create: (data: object) => ({ ...data, id: storedUser.id }),
      save: async (entity: object) => entity,
      createQueryBuilder: () => ({
        addSelect() {
          return this;
        },
        where() {
          return this;
        },
        getOne: async () => storedUser,
      }),
    }),
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

function lifetimeOf(token: string): number {
  const { iat, exp } = jwt.decode(token) as JwtPayload;
  return exp! - iat!;
}

describe('JWT expiration', () => {
  it('is the same for register and login tokens', async () => {
    const registerRes = await request(app)
      .post('/api/auth/register')
      .send({ email: storedUser.email, password: 'correct-password', name: storedUser.name });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: storedUser.email, password: 'correct-password' });

    expect(registerRes.status).toBe(201);
    expect(loginRes.status).toBe(200);

    const registerLifetime = lifetimeOf(registerRes.body.token);
    expect(registerLifetime).toBeGreaterThan(0);
    expect(lifetimeOf(loginRes.body.token)).toBe(registerLifetime);
  });
});
