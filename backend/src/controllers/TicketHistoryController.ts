import type { Response } from 'express';
import { requireUser, type AuthRequest } from '../middlewares/AuthMiddleware.js';
import { ticketHistoryService } from '../services/TicketHistoryService.js';
import { ticketService, canSeeHistory } from '../services/TicketService.js';
import { NotFoundError, ForbiddenError } from '../errors/AppError.js';
import { idParamsSchema } from '../validations/CommonValidation.js';
import { auditQuerySchema } from '../validations/AuditValidation.js';

/**
 * Controlador de Historial de Tickets.
 */
export class TicketHistoryController {
  /**
   * Obtiene el historial de un ticket específico.
   */
  async getTicketHistory(req: AuthRequest, res: Response): Promise<void> {
    const { id: ticketId } = idParamsSchema.parse(req.params);

    const user = requireUser(req);

    const ticket = await ticketService.getTicketById(ticketId, user);

    if (!ticket) {
      throw new NotFoundError('Ticket');
    }

    if (!canSeeHistory(ticket, user)) {
      throw new ForbiddenError('No tienes permisos para ver el historial de este ticket');
    }

    const history = await ticketHistoryService.getTicketHistory(ticketId);
    res.json(history);
  }

  /**
   * Obtiene la auditoría global de todo el sistema.
   * Solo para administradores.
   */
  async getGlobalAudit(req: AuthRequest, res: Response): Promise<void> {
    const filters = auditQuerySchema.parse(req.query);

    const history = await ticketHistoryService.getGlobalAudit(filters);
    res.json(history);
  }
}

export const ticketHistoryController = new TicketHistoryController();
