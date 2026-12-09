import { AppDataSource } from '../config/database.js';
import { Ticket, TicketStatus, TicketPriority } from '../entities/Ticket.js';
import { TicketComment } from '../entities/TicketComment.js';
import { TicketHistory } from '../entities/TicketHistory.js';
import { User, UserRole } from '../entities/User.js';
import type { Repository, FindManyOptions } from 'typeorm';
import {
  ForbiddenError,
  NotFoundError,
  BusinessRuleError,
  ConflictError,
} from '../errors/AppError.js';

export class TicketService {
  private repository: Repository<Ticket>;

  constructor() {
    this.repository = AppDataSource.getRepository(Ticket);
  }

  async createTicket(
    data: { title: string; description: string; priority: TicketPriority },
    creator: User,
  ): Promise<Ticket> {
    const ticket = this.repository.create({
      ...data,
      createdBy: creator,
      status: TicketStatus.OPEN,
    });

    return await this.repository.save(ticket);
  }

  async getAllTickets(user: User): Promise<Ticket[]> {
    const queryOptions: FindManyOptions<Ticket> = {
      relations: ['createdBy', 'assignedTo'],
    };

    if (user.role === UserRole.CLIENT) {
      queryOptions.where = { createdBy: { id: user.id } };
    }

    return await this.repository.find(queryOptions);
  }

  /**
   * Los usuarios CLIENT solo pueden ver sus propios tickets.
   * El historial solo se incluye para quien puede verlo (ver `canSeeHistory`).
   */
  async getTicketById(id: number, user: Pick<User, 'id' | 'role'>): Promise<Ticket | null> {
    const ticket = await this.repository.findOne({
      where: { id },
      relations: [
        'createdBy',
        'assignedTo',
        'comments',
        'comments.author',
        'history',
        'history.changedBy',
      ],
    });

    if (!ticket) return null;

    if (user.role === UserRole.CLIENT && ticket.createdBy.id !== user.id) {
      throw new ForbiddenError('No tienes permisos para ver este ticket.');
    }

    if (user.role === UserRole.CLIENT && ticket.comments) {
      ticket.comments = ticket.comments.filter((comment) => !comment.isInternal);
    }

    if (!canSeeHistory(ticket, user)) {
      delete (ticket as Partial<Ticket>).history;
    }

    return ticket;
  }

  async changeStatus(ticketId: number, nextStatus: TicketStatus, user: User): Promise<Ticket> {
    const ticket = await this.repository.findOne({
      where: { id: ticketId },
      relations: ['createdBy', 'assignedTo'],
    });

    if (!ticket) {
      throw new NotFoundError('Ticket');
    }

    if (user.role === UserRole.CLIENT) {
      if (ticket.createdBy.id !== user.id) {
        throw new ForbiddenError('No puedes modificar tickets de otros usuarios.');
      }

      if (nextStatus !== TicketStatus.REOPENED) {
        throw new BusinessRuleError('Los clientes solo pueden reabrir tickets.');
      }
    }

    assertAgentIsAssigned(ticket, user);

    if (!this.isValidTransition(ticket.status, nextStatus)) {
      throw new BusinessRuleError(
        `Intento ilegal de cambiar de ${ticket.status} a ${nextStatus}.`,
        'INVALID_STATUS_TRANSITION',
      );
    }

    ticket.status = nextStatus;
    ticket.updatedBy = user;

    return await this.repository.save(ticket);
  }

  async updatePriority(ticketId: number, newPriority: TicketPriority, user: User): Promise<Ticket> {
    const ticket = await this.repository.findOne({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundError('Ticket');

    if (user.role === UserRole.CLIENT) {
      throw new ForbiddenError('Los clientes no pueden cambiar la prioridad.');
    }

    ticket.priority = newPriority;
    ticket.updatedBy = user;

    return await this.repository.save(ticket);
  }

  /**
   * Asigna un ticket a un agente específico, o lo desasigna si `agent` es null.
   * Solo los administradores pueden asignar tickets.
   * El cambio queda auditado por TicketSubscriber.
   */
  async assignTicket(ticketId: number, agent: User | null, admin: User): Promise<Ticket> {
    const ticket = await this.repository.findOne({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundError('Ticket');

    if (admin.role !== UserRole.ADMIN) {
      throw new ForbiddenError('Solo los administradores pueden asignar tickets.');
    }

    ticket.assignedTo = agent;
    ticket.updatedBy = admin;

    return await this.repository.save(ticket);
  }

  /**
   * Un AGENT toma un ticket sin dueño de la cola común.
   * El update es atómico: solo aplica si el ticket sigue sin asignar y no está cerrado,
   * así que de dos claims concurrentes exactamente uno afecta la fila.
   * No cambia el estado del ticket.
   *
   * El UPDATE del query builder no dispara TicketSubscriber, así que la entrada de
   * historial se escribe aquí, en la misma transacción que la asignación.
   */
  async claimTicket(ticketId: number, agent: User): Promise<Ticket> {
    const result = await AppDataSource.transaction(async (manager) => {
      const updated = await manager
        .createQueryBuilder()
        .update(Ticket)
        .set({ assignedTo: { id: agent.id } })
        .where('id = :id', { id: ticketId })
        .andWhere('"assignedToId" IS NULL')
        .andWhere('status != :closed', { closed: TicketStatus.CLOSED })
        .execute();

      if (updated.affected) {
        await manager.save(
          manager.create(TicketHistory, {
            field: 'assignedTo',
            oldValue: null,
            newValue: agent.name,
            changedBy: agent,
            ticket: { id: ticketId },
          }),
        );
      }

      return updated;
    });

    if (!result.affected) {
      const ticket = await this.repository.findOne({ where: { id: ticketId } });
      if (!ticket) throw new NotFoundError('Ticket');
      if (ticket.status === TicketStatus.CLOSED) {
        throw new ConflictError('No se puede tomar un ticket cerrado.', 'TICKET_CLOSED');
      }
      throw new ConflictError('El ticket ya tiene un agente asignado.', 'TICKET_ALREADY_ASSIGNED');
    }

    const claimed = await this.repository.findOne({
      where: { id: ticketId },
      relations: ['createdBy', 'assignedTo'],
    });
    if (!claimed) throw new NotFoundError('Ticket');
    return claimed;
  }

  async addComment(
    ticketId: number,
    data: { content: string; isInternal?: boolean },
    user: User,
  ): Promise<TicketComment> {
    const ticket = await this.repository.findOne({
      where: { id: ticketId },
      relations: ['createdBy', 'assignedTo'],
    });

    if (!ticket) {
      throw new NotFoundError('Ticket');
    }

    if (user.role === UserRole.CLIENT && ticket.createdBy.id !== user.id) {
      throw new ForbiddenError('No puedes comentar en tickets ajenos.');
    }

    assertAgentIsAssigned(ticket, user);

    const commentRepository = AppDataSource.getRepository(TicketComment);

    const isInternal =
      user.role === UserRole.AGENT || user.role === UserRole.ADMIN
        ? (data.isInternal ?? false)
        : false;

    const comment = commentRepository.create({
      content: data.content,
      isInternal,
      author: user,
      ticket: ticket,
    });

    return await commentRepository.save(comment);
  }

  private readonly TRANSITION_MAP: Record<TicketStatus, TicketStatus[]> = {
    [TicketStatus.OPEN]: [TicketStatus.IN_PROGRESS],
    [TicketStatus.IN_PROGRESS]: [TicketStatus.CLOSED],
    [TicketStatus.CLOSED]: [TicketStatus.REOPENED],
    [TicketStatus.REOPENED]: [TicketStatus.IN_PROGRESS, TicketStatus.CLOSED],
  };

  private isValidTransition(current: TicketStatus, next: TicketStatus): boolean {
    const allowed = this.TRANSITION_MAP[current] || [];
    return allowed.includes(next);
  }
}

export const ticketService = new TicketService();

/**
 * Regla de acceso: el historial de un ticket es visible para ADMIN y para el AGENT asignado.
 */
export function canSeeHistory(
  ticket: Pick<Ticket, 'assignedTo'>,
  user: Pick<User, 'id' | 'role'>,
): boolean {
  if (user.role === UserRole.ADMIN) return true;
  return user.role === UserRole.AGENT && ticket.assignedTo?.id === user.id;
}

/**
 * Regla de acceso: un AGENT solo trabaja (cambia estado, comenta) tickets asignados a él.
 * Para trabajar uno sin asignar debe tomarlo antes con `POST /tickets/:id/claim`.
 */
function assertAgentIsAssigned(
  ticket: Pick<Ticket, 'assignedTo'>,
  user: Pick<User, 'id' | 'role'>,
) {
  if (user.role === UserRole.AGENT && ticket.assignedTo?.id !== user.id) {
    throw new ForbiddenError('Solo el agente asignado puede trabajar este ticket. Tómalo primero.');
  }
}
