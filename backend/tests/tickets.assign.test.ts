import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateEvent } from 'typeorm';
import type { Ticket } from '../src/entities/Ticket.js';

type UserRow = { id: number; role: string; name: string };
type Row = { id: number; status: string; priority: string; assignedToId: number | null };

const tickets = new Map<number, Row>();
const users = new Map<number, UserRow>();
const history: Array<Record<string, unknown>> = [];

// In-memory stand-in for Postgres. `save` mimics TypeORM: it loads the database entity
// with relation ids only (`{ id }`, even when the FK is NULL), persists the change and then fires the real
// TicketSubscriber.afterUpdate, so the audit path is exercised end to end.
const manager = {
  findOneBy: async (_entity: unknown, { id }: { id: number }) => users.get(id) ?? null,
  save: async (entries: Array<Record<string, unknown>>) => {
    history.push(...entries);
    return entries;
  },
};

vi.mock('../src/config/database.js', () => ({
  AppDataSource: {
    getRepository: () => ({
      findOneBy: async ({ id }: { id: number }) => users.get(id) ?? null,
      findOne: async ({ where }: { where: { id: number } }) => {
        const row = tickets.get(where.id);
        return row ? { id: row.id, status: row.status, priority: row.priority } : null;
      },
      save: async (entity: Ticket) => {
        const row = tickets.get(entity.id)!;
        const databaseEntity = {
          id: row.id,
          status: row.status,
          priority: row.priority,
          // Same shape TypeORM's relation-id loader gives: { id: null } when the FK is NULL.
          assignedTo: { id: row.assignedToId },
        };
        row.assignedToId = entity.assignedTo?.id ?? null;
        await subscriber.afterUpdate({
          entity,
          databaseEntity,
          manager,
        } as unknown as UpdateEvent<Ticket>);
        return entity;
      },
    }),
  },
}));

const { TicketSubscriber } = await import('../src/subscribers/TicketSubscriber.js');
const subscriber = new TicketSubscriber();
const { createApp } = await import('../src/app.js');
const app = createApp();

function bearer(userId: number) {
  const user = users.get(userId)!;
  const token = jwt.sign({ userId, email: 'x@example.com', role: user.role }, 'test-secret');
  return `Bearer ${token}`;
}

function assign(agentId: unknown) {
  return request(app)
    .patch('/api/tickets/1/assign')
    .set('Authorization', bearer(ADMIN))
    .send({ agentId });
}

const ADMIN = 1;
const AGENT = 10;
const OTHER_AGENT = 11;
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
  tickets.set(1, { id: 1, status: 'OPEN', priority: 'MEDIUM', assignedToId: null });
});

describe('PATCH /api/tickets/:id/assign', () => {
  it('unassigns the ticket when agentId is null', async () => {
    tickets.get(1)!.assignedToId = AGENT;

    const res = await assign(null);

    expect(res.status).toBe(200);
    expect(res.body.assignedTo).toBeNull();
    expect(tickets.get(1)!.assignedToId).toBeNull();
  });

  it('assign → unassign → reassign leaves 3 history entries', async () => {
    expect((await assign(AGENT)).status).toBe(200);
    expect((await assign(null)).status).toBe(200);
    expect((await assign(OTHER_AGENT)).status).toBe(200);

    expect(history).toHaveLength(3);
    expect(history.map(({ field, oldValue, newValue }) => [field, oldValue, newValue])).toEqual([
      ['assignedTo', null, 'Agent'],
      ['assignedTo', 'Agent', null],
      ['assignedTo', null, 'Other Agent'],
    ]);
    for (const entry of history) {
      expect(entry.changedBy).toMatchObject({ id: ADMIN });
    }
  });

  it('does not record history when the agent does not change', async () => {
    tickets.get(1)!.assignedToId = AGENT;

    await assign(AGENT);

    expect(history).toHaveLength(0);
  });

  it('rejects a non-numeric agentId with 400', async () => {
    const res = await assign('unassigned');

    expect(res.status).toBe(400);
    expect(tickets.get(1)!.assignedToId).toBeNull();
  });

  it('rejects assigning to a non-agent with 422', async () => {
    const res = await assign(CLIENT);

    expect(res.status).toBe(422);
    expect(tickets.get(1)!.assignedToId).toBeNull();
  });
});
