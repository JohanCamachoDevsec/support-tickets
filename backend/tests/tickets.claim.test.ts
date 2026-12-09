import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { id: number; status: string; assignedToId: number | null };

// In-memory stand-in for Postgres. The conditional UPDATE is applied as a single
// synchronous check-and-set, mirroring the row-level atomicity the real DB gives us.
const tickets = new Map<number, Row>();
const users = new Map<number, { id: number; role: string; name: string }>();
const history: Array<Record<string, unknown>> = [];

function fakeUpdateBuilder() {
  let assignTo: number | undefined;
  let id: number | undefined;
  const builder = {
    update: () => builder,
    set: (values: { assignedTo: { id: number } }) => {
      assignTo = values.assignedTo.id;
      return builder;
    },
    where: (_sql: string, params: { id: number }) => {
      id = params.id;
      return builder;
    },
    andWhere: () => builder,
    execute: async () => {
      const row = tickets.get(id!);
      if (row && row.assignedToId === null && row.status !== 'CLOSED') {
        row.assignedToId = assignTo!;
        return { affected: 1 };
      }
      return { affected: 0 };
    },
  };
  return builder;
}

vi.mock('../src/config/database.js', () => ({
  AppDataSource: {
    getRepository: () => ({
      findOneBy: async ({ id }: { id: number }) => users.get(id) ?? null,
      findOne: async ({ where }: { where: { id: number } }) => {
        const row = tickets.get(where.id);
        if (!row) return null;
        return {
          id: row.id,
          status: row.status,
          assignedTo: row.assignedToId === null ? null : users.get(row.assignedToId),
        };
      },
      createQueryBuilder: fakeUpdateBuilder,
    }),
    transaction: async <T>(work: (manager: unknown) => Promise<T>) =>
      work({
        createQueryBuilder: fakeUpdateBuilder,
        create: (_entity: unknown, data: Record<string, unknown>) => data,
        save: async (entry: Record<string, unknown>) => {
          history.push(entry);
          return entry;
        },
      }),
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

function bearer(userId: number) {
  const user = users.get(userId)!;
  const token = jwt.sign({ userId, email: 'x@example.com', role: user.role }, 'test-secret');
  return `Bearer ${token}`;
}

const AGENT = 10;
const OTHER_AGENT = 11;
const ADMIN = 1;
const CLIENT = 20;

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  users.clear();
  tickets.clear();
  history.length = 0;
  users.set(ADMIN, { id: ADMIN, role: 'ADMIN', name: 'Admin' });
  users.set(AGENT, { id: AGENT, role: 'AGENT', name: 'Agent' });
  users.set(OTHER_AGENT, { id: OTHER_AGENT, role: 'AGENT', name: 'Other Agent' });
  users.set(CLIENT, { id: CLIENT, role: 'CLIENT', name: 'Client' });
  tickets.set(1, { id: 1, status: 'OPEN', assignedToId: null });
});

describe('POST /api/tickets/:id/claim', () => {
  it('assigns an unowned ticket to the calling agent without changing its status', async () => {
    const res = await request(app).post('/api/tickets/1/claim').set('Authorization', bearer(AGENT));

    expect(res.status).toBe(200);
    expect(res.body.assignedTo).toMatchObject({ id: AGENT });
    expect(res.body.status).toBe('OPEN');
    expect(tickets.get(1)!.assignedToId).toBe(AGENT);
  });

  it('records the claim in the ticket history', async () => {
    await request(app).post('/api/tickets/1/claim').set('Authorization', bearer(AGENT));

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      field: 'assignedTo',
      oldValue: null,
      newValue: 'Agent',
      changedBy: { id: AGENT },
      ticket: { id: 1 },
    });
  });

  it('returns 409 when the ticket already has an owner', async () => {
    tickets.get(1)!.assignedToId = OTHER_AGENT;

    const res = await request(app).post('/api/tickets/1/claim').set('Authorization', bearer(AGENT));

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TICKET_ALREADY_ASSIGNED');
    expect(tickets.get(1)!.assignedToId).toBe(OTHER_AGENT);
    expect(history).toHaveLength(0);
  });

  it('lets exactly one of two concurrent claims win', async () => {
    const [a, b] = await Promise.all([
      request(app).post('/api/tickets/1/claim').set('Authorization', bearer(AGENT)),
      request(app).post('/api/tickets/1/claim').set('Authorization', bearer(OTHER_AGENT)),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const winner = a.status === 200 ? AGENT : OTHER_AGENT;
    expect(tickets.get(1)!.assignedToId).toBe(winner);
    expect(history).toHaveLength(1);
  });

  it('returns 404 for a ticket that does not exist', async () => {
    const res = await request(app)
      .post('/api/tickets/999/claim')
      .set('Authorization', bearer(AGENT));

    expect(res.status).toBe(404);
  });

  it('returns 409 for a closed ticket', async () => {
    tickets.set(2, { id: 2, status: 'CLOSED', assignedToId: null });

    const res = await request(app).post('/api/tickets/2/claim').set('Authorization', bearer(AGENT));

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TICKET_CLOSED');
    expect(tickets.get(2)!.assignedToId).toBeNull();
  });

  it.each([
    ['CLIENT', CLIENT],
    ['ADMIN', ADMIN],
  ])('returns 403 for %s', async (_role, userId) => {
    const res = await request(app)
      .post('/api/tickets/1/claim')
      .set('Authorization', bearer(userId));

    expect(res.status).toBe(403);
    expect(tickets.get(1)!.assignedToId).toBeNull();
  });
});
