import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ADMIN = { id: 1, name: 'Ana Admin', email: 'admin@demo.example.com', role: 'ADMIN' };

// In-memory stand-in for Postgres: enough for authenticate, login and register.
const findOneBy = vi.fn();
const getOne = vi.fn();
const save = vi.fn();
vi.mock('../src/config/database.js', () => ({
  AppDataSource: {
    getRepository: () => ({
      findOneBy,
      create: (data: object) => ({ id: 99, ...data }),
      save,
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

const { env } = await import('../src/config/env.js');
const { createApp } = await import('../src/app.js');
const app = createApp();

const adminToken = jwt.sign(
  { userId: ADMIN.id, email: ADMIN.email, role: ADMIN.role },
  'test-secret',
);
const newUser = { name: 'Nuevo Usuario', email: 'nuevo@example.com', password: 'password123' };

describe('DEMO_MODE', () => {
  beforeEach(() => {
    findOneBy.mockReset();
    getOne.mockReset();
    save.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    env.DEMO_MODE = true;
  });

  afterEach(() => {
    env.DEMO_MODE = false;
  });

  it('blocks public registration', async () => {
    const res = await request(app).post('/api/auth/register').send(newUser);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('DEMO_MODE_RESTRICTED');
    expect(save).not.toHaveBeenCalled();
  });

  it('blocks admins from creating users', async () => {
    findOneBy.mockResolvedValue(ADMIN);

    const res = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...newUser, role: 'ADMIN' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('DEMO_MODE_RESTRICTED');
    expect(save).not.toHaveBeenCalled();
  });

  it('still requires authentication before the demo check on POST /users', async () => {
    const res = await request(app)
      .post('/api/users')
      .send({ ...newUser, role: 'CLIENT' });

    expect(res.status).toBe(401);
  });

  it('rejects login for accounts that are not demo accounts', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'someone@example.com', password: 'whatever' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('DEMO_MODE_RESTRICTED');
    expect(getOne).not.toHaveBeenCalled();
  });

  it('lets demo accounts log in', async () => {
    getOne.mockResolvedValue({ ...ADMIN, password: await bcrypt.hash('Demo1234!', 4) });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'Admin@Demo.Example.com', password: 'Demo1234!' });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('leaves registration open when DEMO_MODE is off', async () => {
    env.DEMO_MODE = false;
    findOneBy.mockResolvedValue(null);
    save.mockResolvedValue(undefined);

    const res = await request(app).post('/api/auth/register').send(newUser);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: newUser.email, role: 'CLIENT' });
  });
});
