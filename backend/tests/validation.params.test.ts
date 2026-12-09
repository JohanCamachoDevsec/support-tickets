import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Role = 'ADMIN' | 'AGENT' | 'CLIENT';
const ROLE_BY_ID: Record<number, Role> = { 1: 'ADMIN', 2: 'AGENT', 3: 'CLIENT' };
const ID_BY_ROLE: Record<Role, number> = { ADMIN: 1, AGENT: 2, CLIENT: 3 };

// `authenticate` always loads the caller with findOneBy; any other
// repository call means validation let the request through.
const repoCall = vi.fn();
vi.mock('../src/config/database.js', () => ({
  AppDataSource: {
    getRepository: () => ({
      findOneBy: async ({ id }: { id: number }) => ({ id, role: ROLE_BY_ID[id] }),
      findOne: repoCall,
      find: repoCall,
    }),
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

function bearer(role: Role) {
  const token = jwt.sign({ userId: ID_BY_ROLE[role], email: 'a@example.com', role }, 'test-secret');
  return `Bearer ${token}`;
}

beforeEach(() => {
  repoCall.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('ticket :id param', () => {
  it.each(['abc', '0', '-3', '1.5'])('GET /api/tickets/%s returns 400', async (id) => {
    const res = await request(app).get(`/api/tickets/${id}`).set('Authorization', bearer('CLIENT'));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(repoCall).not.toHaveBeenCalled();
  });

  it('GET /api/tickets/abc/history returns 400', async () => {
    const res = await request(app)
      .get('/api/tickets/abc/history')
      .set('Authorization', bearer('ADMIN'));

    expect(res.status).toBe(400);
    expect(repoCall).not.toHaveBeenCalled();
  });

  it('PATCH /api/tickets/abc/status returns 400', async () => {
    const res = await request(app)
      .patch('/api/tickets/abc/status')
      .set('Authorization', bearer('ADMIN'))
      .send({ status: 'OPEN' });

    expect(res.status).toBe(400);
    expect(repoCall).not.toHaveBeenCalled();
  });
});

describe('GET /api/audit filters', () => {
  it.each([
    ['startDate', 'not-a-date'],
    ['endDate', '2024-13-01'],
    ['startDate', '2024-02-30'],
    ['userId', 'abc'],
  ])('returns 400 for %s=%s', async (param, value) => {
    const res = await request(app)
      .get('/api/audit')
      .query({ [param]: value })
      .set('Authorization', bearer('ADMIN'));

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(repoCall).not.toHaveBeenCalled();
  });

  it('accepts valid filters', async () => {
    repoCall.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/audit')
      .query({ userId: '2', field: 'status', startDate: '2024-01-01', endDate: '2024-01-31' })
      .set('Authorization', bearer('ADMIN'));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
