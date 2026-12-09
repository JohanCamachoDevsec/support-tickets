import 'reflect-metadata';
import bcrypt from 'bcryptjs';
import type { EntityManager } from 'typeorm';
import { AppDataSource } from './config/database.js';
import { env } from './config/env.js';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demo/accounts.js';
import { User, UserRole } from './entities/User.js';
import { Ticket, TicketPriority, TicketStatus } from './entities/Ticket.js';
import { TicketComment } from './entities/TicketComment.js';

/**
 * Crea o restaura las cuentas de demo (una por rol) y, si el cliente demo aún no tiene
 * tickets, siembra algunos de ejemplo. Se ejecuta a mano (`npm run seed:demo`), nunca con
 * las migraciones, para que las cuentas no aparezcan en cualquier entorno.
 *
 * Es idempotente: volver a ejecutarlo restablece nombre, rol y contraseña de las cuentas
 * sin duplicar tickets.
 *
 * Con `--reset` borra antes todos los tickets (con sus comentarios e historial) para dejar
 * la demo como recién sembrada; pensado para un cron diario. Solo se permite con
 * `DEMO_MODE=true`, para no vaciar nunca una BD que no sea la de la demo.
 */
const reset = process.argv.includes('--reset');
// Solo errores: TypeORM ignora `logging: false` en setOptions y mantendría el log de SQL.
AppDataSource.setOptions({ synchronize: false, logging: ['error'] });

async function upsertDemoUsers(manager: EntityManager) {
  const password = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = {} as Record<UserRole, User>;

  for (const account of DEMO_ACCOUNTS) {
    const existing = await manager.findOneBy(User, { email: account.email });
    const user = manager.merge(User, existing ?? manager.create(User), { ...account, password });
    users[account.role] = await manager.save(user);
    console.log(`  ${existing ? 'restaurado' : 'creado'}: ${account.email} (${account.role})`);
  }

  return { client: users.CLIENT, agent: users.AGENT, admin: users.ADMIN };
}

interface SampleTicket {
  title: string;
  description: string;
  priority: TicketPriority;
  assigned: boolean;
  statuses: TicketStatus[];
  comments: { by: 'client' | 'agent'; content: string; isInternal?: boolean }[];
}

const SAMPLE_TICKETS: SampleTicket[] = [
  {
    title: 'No puedo acceder al portal de facturación',
    description:
      'Desde esta mañana, al entrar al portal de facturación aparece "Sesión no válida" aunque las credenciales son correctas.',
    priority: TicketPriority.HIGH,
    assigned: true,
    statuses: [TicketStatus.IN_PROGRESS],
    comments: [
      {
        by: 'agent',
        content: 'Gracias por avisar. Estamos revisando la configuración de tu cuenta.',
      },
      {
        by: 'agent',
        content: 'La cuenta tiene el SSO desactivado tras la migración; pendiente de reactivar.',
        isInternal: true,
      },
      { by: 'client', content: 'Perfecto, quedo atenta. Necesito emitir facturas hoy.' },
    ],
  },
  {
    title: 'Error al exportar el informe mensual en PDF',
    description: 'El botón "Exportar PDF" del informe mensual descarga un archivo vacío.',
    priority: TicketPriority.MEDIUM,
    assigned: true,
    statuses: [TicketStatus.IN_PROGRESS, TicketStatus.CLOSED],
    comments: [
      {
        by: 'agent',
        content: 'Corregido en la última versión. ¿Puedes confirmar que ya funciona?',
      },
      { by: 'client', content: 'Confirmado, ya se exporta bien. ¡Gracias!' },
    ],
  },
  {
    title: 'La aplicación móvil se cierra al iniciar sesión',
    description: 'En Android 14, la app se cierra justo después de introducir la contraseña.',
    priority: TicketPriority.HIGH,
    assigned: false,
    statuses: [],
    comments: [],
  },
  {
    title: 'Solicitud de cambio de correo de contacto',
    description: 'Quiero que las notificaciones lleguen a facturacion@empresa-demo.example.com.',
    priority: TicketPriority.LOW,
    assigned: false,
    statuses: [],
    comments: [],
  },
];

async function seedSampleTickets(
  manager: EntityManager,
  { client, agent, admin }: Awaited<ReturnType<typeof upsertDemoUsers>>,
) {
  const existing = await manager.countBy(Ticket, { createdBy: { id: client.id } });
  if (existing > 0) {
    console.log(`  el cliente demo ya tiene ${existing} tickets; no se crean más`);
    return;
  }

  for (const sample of SAMPLE_TICKETS) {
    let ticket = await manager.save(
      manager.create(Ticket, {
        title: sample.title,
        description: sample.description,
        priority: sample.priority,
        status: TicketStatus.OPEN,
        createdBy: client,
      }),
    );

    // Cada cambio pasa por save() con `updatedBy`, así TicketSubscriber escribe el historial.
    if (sample.assigned) {
      ticket = await manager.save(Object.assign(ticket, { assignedTo: agent, updatedBy: admin }));
    }
    for (const status of sample.statuses) {
      ticket = await manager.save(Object.assign(ticket, { status, updatedBy: agent }));
    }
    for (const comment of sample.comments) {
      await manager.save(
        manager.create(TicketComment, {
          content: comment.content,
          isInternal: comment.isInternal ?? false,
          author: comment.by === 'client' ? client : agent,
          ticket,
        }),
      );
    }
  }
  console.log(`  ${SAMPLE_TICKETS.length} tickets de ejemplo creados`);
}

async function deleteAllTickets(manager: EntityManager) {
  await manager.query('TRUNCATE "ticket_history", "ticket_comment", "ticket" RESTART IDENTITY');
  console.log('  tickets, comentarios e historial borrados');
}

if (reset && !env.DEMO_MODE) {
  console.error('--reset borra todos los tickets y solo se permite con DEMO_MODE=true.');
  process.exit(1);
}

try {
  await AppDataSource.initialize();
  console.log(reset ? 'Restableciendo la demo:' : 'Sembrando datos de demo:');
  await AppDataSource.transaction(async (manager) => {
    if (reset) await deleteAllTickets(manager);
    const users = await upsertDemoUsers(manager);
    await seedSampleTickets(manager, users);
  });
  await AppDataSource.destroy();
} catch (error) {
  console.error('Error al sembrar los datos de demo:', error);
  process.exit(1);
}
