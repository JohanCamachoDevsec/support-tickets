import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type UserRow = { id: number; role: string; name: string };
type Row = {
  id: number;
  status: string;
  priority: string;
  createdById: number;
  assignedToId: number | null;
};

const users = new Map<number, UserRow>();
const tickets = new Map<number, Row>();
const comments: Array<Record<string, unknown>> = [];

// In-memory stand-in for Postgres, shared by every repository the routes touch.
// `findOne` hydrates the relations the services ask for; `save` persists either a
// ticket (status/priority) or a comment (anything with `content`).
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
          priority: row.priority,
          createdBy: users.get(row.createdById),
          assignedTo: row.assignedToId === null ? null : users.get(row.assignedToId),
          comments: [
            { id: 1, content: 'public', isInternal: false },
            { id: 2, content: 'internal', isInternal: true },
          ],
          history: [{ id: 1, field: 'status', oldValue: 'OPEN', newValue: 'IN_PROGRESS' }],
        };
      },
      find: async () => [],
      create: (data: Record<string, unknown>) => data,
      save: async (entity: Record<string, unknown>) => {
        if ('content' in entity) {
          comments.push(entity);
          return { ...entity, ticket: undefined };
        }
        const row = tickets.get(entity.id as number)!;
        row.status = entity.status as string;
        row.priority = entity.priority as string;
        return { id: row.id, status: row.status, priority: row.priority };
      },
    }),
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

const ADMIN = 1;
const AGENT = 10;
const OTHER_AGENT = 11;
const CLIENT = 20;
const OTHER_CLIENT = 21;

/** Token whose `role` claim can differ from the DB, to prove the DB wins. */
function bearer(userId: number, role = users.get(userId)?.role ?? 'CLIENT') {
  const token = jwt.sign({ userId, email: 'x@example.com', role }, 'test-secret');
  return `Bearer ${token}`;
}

function changeStatus(userId: number, status: string, ticketId = 1) {
  return request(app)
    .patch(`/api/tickets/${ticketId}/status`)
    .set('Authorization', bearer(userId))
    .send({ status });
}

function comment(userId: number, body: Record<string, unknown> = { content: 'hola' }) {
  return request(app)
    .post('/api/tickets/1/comments')
    .set('Authorization', bearer(userId))
    .send(body);
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  users.clear();
  tickets.clear();
  comments.length = 0;
  users.set(ADMIN, { id: ADMIN, role: 'ADMIN', name: 'Admin' });
  users.set(AGENT, { id: AGENT, role: 'AGENT', name: 'Agent' });
  users.set(OTHER_AGENT, { id: OTHER_AGENT, role: 'AGENT', name: 'Other Agent' });
  users.set(CLIENT, { id: CLIENT, role: 'CLIENT', name: 'Client' });
  users.set(OTHER_CLIENT, { id: OTHER_CLIENT, role: 'CLIENT', name: 'Other Client' });
  // Ticket 1: created by CLIENT, assigned to AGENT.
  tickets.set(1, {
    id: 1,
    status: 'OPEN',
    priority: 'MEDIUM',
    createdById: CLIENT,
    assignedToId: AGENT,
  });
});

describe('role comes from the database, not the token', () => {
  it('rejects a token claiming ADMIN when the DB says CLIENT', async () => {
    const res = await request(app)
      .patch('/api/tickets/1/assign')
      .set('Authorization', bearer(CLIENT, 'ADMIN'))
      .send({ agentId: OTHER_AGENT });

    expect(res.status).toBe(403);
  });

  it('honours a promotion in the DB even if the token still says CLIENT', async () => {
    users.get(OTHER_CLIENT)!.role = 'ADMIN';

    const res = await request(app)
      .get('/api/tickets/1')
      .set('Authorization', bearer(OTHER_CLIENT, 'CLIENT'));

    expect(res.status).toBe(200);
    expect(res.body.history).toBeDefined();
  });

  it('returns 401 when the user in the token no longer exists', async () => {
    const res = await request(app).get('/api/tickets').set('Authorization', bearer(999, 'ADMIN'));

    expect(res.status).toBe(401);
  });
});

describe('GET /api/tickets/:id', () => {
  it.each([
    ['ADMIN', ADMIN, true],
    ['assigned AGENT', AGENT, true],
    ['unassigned AGENT', OTHER_AGENT, false],
    ['owner CLIENT', CLIENT, false],
  ])('%s → history included: %s', async (_who, userId, hasHistory) => {
    const res = await request(app).get('/api/tickets/1').set('Authorization', bearer(userId));

    expect(res.status).toBe(200);
    expect('history' in res.body).toBe(hasHistory);
  });

  it('hides internal comments from the owner CLIENT', async () => {
    const res = await request(app).get('/api/tickets/1').set('Authorization', bearer(CLIENT));

    expect(res.body.comments.map((c: { content: string }) => c.content)).toEqual(['public']);
  });

  it('returns 403 to a CLIENT that does not own the ticket', async () => {
    const res = await request(app).get('/api/tickets/1').set('Authorization', bearer(OTHER_CLIENT));

    expect(res.status).toBe(403);
  });
});

describe('GET /api/tickets/:id/history', () => {
  it.each([
    ['ADMIN', ADMIN, 200],
    ['assigned AGENT', AGENT, 200],
    ['unassigned AGENT', OTHER_AGENT, 403],
    ['owner CLIENT', CLIENT, 403],
    ['other CLIENT', OTHER_CLIENT, 403],
  ])('%s → %i', async (_who, userId, status) => {
    const res = await request(app)
      .get('/api/tickets/1/history')
      .set('Authorization', bearer(userId));

    expect(res.status).toBe(status);
  });
});

describe('PATCH /api/tickets/:id/status — who can act', () => {
  it.each([
    ['ADMIN', ADMIN, 200],
    ['assigned AGENT', AGENT, 200],
    ['unassigned AGENT', OTHER_AGENT, 403],
  ])('%s moving OPEN → IN_PROGRESS → %i', async (_who, userId, status) => {
    const res = await changeStatus(userId, 'IN_PROGRESS');

    expect(res.status).toBe(status);
    expect(tickets.get(1)!.status).toBe(status === 200 ? 'IN_PROGRESS' : 'OPEN');
  });

  it('returns 403 to an AGENT on an unassigned ticket (must claim first)', async () => {
    tickets.get(1)!.assignedToId = null;

    const res = await changeStatus(AGENT, 'IN_PROGRESS');

    expect(res.status).toBe(403);
  });

  it('lets the owner CLIENT reopen a closed ticket', async () => {
    tickets.get(1)!.status = 'CLOSED';

    const res = await changeStatus(CLIENT, 'REOPENED');

    expect(res.status).toBe(200);
    expect(tickets.get(1)!.status).toBe('REOPENED');
  });

  it('returns 422 when a CLIENT tries anything other than reopening', async () => {
    const res = await changeStatus(CLIENT, 'IN_PROGRESS');

    expect(res.status).toBe(422);
  });

  it('returns 403 when a CLIENT acts on a ticket they do not own', async () => {
    tickets.get(1)!.status = 'CLOSED';

    const res = await changeStatus(OTHER_CLIENT, 'REOPENED');

    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/tickets/:id/status — state machine', () => {
  const STATUSES = ['OPEN', 'IN_PROGRESS', 'CLOSED', 'REOPENED'];
  const ALLOWED: Record<string, string[]> = {
    OPEN: ['IN_PROGRESS'],
    IN_PROGRESS: ['CLOSED'],
    CLOSED: ['REOPENED'],
    REOPENED: ['IN_PROGRESS', 'CLOSED'],
  };
  const cases = STATUSES.flatMap((from) =>
    STATUSES.map((to) => [from, to, ALLOWED[from].includes(to)] as const),
  );

  it.each(cases)('%s → %s allowed: %s', async (from, to, allowed) => {
    tickets.get(1)!.status = from;

    const res = await changeStatus(AGENT, to);

    if (allowed) {
      expect(res.status).toBe(200);
      expect(tickets.get(1)!.status).toBe(to);
    } else {
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('INVALID_STATUS_TRANSITION');
      expect(tickets.get(1)!.status).toBe(from);
    }
  });
});

describe('POST /api/tickets/:id/comments', () => {
  it.each([
    ['ADMIN', ADMIN, 201],
    ['assigned AGENT', AGENT, 201],
    ['unassigned AGENT', OTHER_AGENT, 403],
    ['owner CLIENT', CLIENT, 201],
    ['other CLIENT', OTHER_CLIENT, 403],
  ])('%s → %i', async (_who, userId, status) => {
    const res = await comment(userId);

    expect(res.status).toBe(status);
    expect(comments).toHaveLength(status === 201 ? 1 : 0);
  });

  it('returns 403 to an AGENT on an unassigned ticket (must claim first)', async () => {
    tickets.get(1)!.assignedToId = null;

    const res = await comment(AGENT);

    expect(res.status).toBe(403);
  });

  it('forces isInternal = false for a CLIENT', async () => {
    await comment(CLIENT, { content: 'hola', isInternal: true });

    expect(comments[0]).toMatchObject({ isInternal: false });
  });

  it('lets the assigned AGENT post internal comments', async () => {
    await comment(AGENT, { content: 'nota', isInternal: true });

    expect(comments[0]).toMatchObject({ isInternal: true });
  });
});
