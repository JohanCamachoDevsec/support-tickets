import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DataSource } from 'typeorm';
import { User } from '../entities/User.js';
import { Ticket } from '../entities/Ticket.js';
import { TicketComment } from '../entities/TicketComment.js';
import { TicketHistory } from '../entities/TicketHistory.js';
import { TicketSubscriber } from '../subscribers/TicketSubscriber.js';

const isDevelopment = process.env.NODE_ENV === 'development';

// Resuelto relativo a este archivo: src/migrations/*.ts con tsx, dist/migrations/*.js con node.
const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  synchronize: isDevelopment,
  logging: isDevelopment,
  entities: [User, Ticket, TicketComment, TicketHistory],
  migrations: [path.join(migrationsDir, '*.{ts,js}')],
  subscribers: [TicketSubscriber],
});
