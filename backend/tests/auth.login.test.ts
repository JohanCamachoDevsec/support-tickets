import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Stub the persistence layer so the HTTP stack can be exercised without Postgres.
const getOne = vi.fn();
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
        getOne,
      }),
    }),
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('POST /api/auth/login', () => {
  beforeEach(() => {
    getOne.mockReset();
    // The error handler logs every error; keep test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('returns 401 when the email is not registered', async () => {
    getOne.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever' });

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, code: 'UNAUTHORIZED' });
    expect(res.body).not.toHaveProperty('token');
  });

  it('returns 401 with the same message when the password is wrong', async () => {
    getOne.mockResolvedValue({
      id: 1,
      name: 'Ana',
      email: 'ana@example.com',
      role: 'CLIENT',
      password: await bcrypt.hash('correct-password', 4),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@example.com', password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
    expect(res.body.message).toBe('Credenciales inválidas');
  });

  it('returns 400 when the body fails validation', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(getOne).not.toHaveBeenCalled();
  });
});

describe('GET /health', () => {
  it('responds ok', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
