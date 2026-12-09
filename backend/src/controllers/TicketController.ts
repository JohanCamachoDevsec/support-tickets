import type { Response } from 'express';
import { ticketService } from '../services/TicketService.js';
import { AppDataSource } from '../config/database.js';
import { User, UserRole } from '../entities/User.js';
import { requireUser, type AuthRequest } from '../middlewares/AuthMiddleware.js';
import { NotFoundError, BusinessRuleError } from '../errors/AppError.js';
import {
  createTicketSchema,
  changeStatusSchema,
  updatePrioritySchema,
  addCommentSchema,
  assignTicketSchema,
} from '../validations/TicketValidation.js';
import { idParamsSchema } from '../validations/CommonValidation.js';

/**
 * Controlador para la gestión de tickets.
 */
export const createTicket = async (req: AuthRequest, res: Response) => {
  const validatedData = createTicketSchema.parse(req.body);
  const user = requireUser(req);
  const ticket = await ticketService.createTicket(validatedData, user);
  res.status(201).json(ticket);
};

export const getTickets = async (req: AuthRequest, res: Response) => {
  const user = requireUser(req);
  const tickets = await ticketService.getAllTickets(user);
  res.json(tickets);
};

export const getTicket = async (req: AuthRequest, res: Response) => {
  const { id } = idParamsSchema.parse(req.params);
  const user = requireUser(req);
  const ticket = await ticketService.getTicketById(id, user);
  if (!ticket) throw new NotFoundError('Ticket');
  res.json(ticket);
};

export const changeStatus = async (req: AuthRequest, res: Response) => {
  const { id } = idParamsSchema.parse(req.params);
  const validatedData = changeStatusSchema.parse(req.body);
  const user = requireUser(req);
  const ticket = await ticketService.changeStatus(id, validatedData.status, user);
  res.json(ticket);
};

export const updatePriority = async (req: AuthRequest, res: Response) => {
  const { id } = idParamsSchema.parse(req.params);
  const validatedData = updatePrioritySchema.parse(req.body);
  const user = requireUser(req);
  const ticket = await ticketService.updatePriority(id, validatedData.priority, user);
  res.json(ticket);
};

export const addComment = async (req: AuthRequest, res: Response) => {
  const { id } = idParamsSchema.parse(req.params);
  const validatedData = addCommentSchema.parse(req.body);
  const user = requireUser(req);
  const comment = await ticketService.addComment(id, validatedData, user);
  res.status(201).json(comment);
};

export const claimTicket = async (req: AuthRequest, res: Response) => {
  const { id } = idParamsSchema.parse(req.params);
  const agent = requireUser(req);
  const ticket = await ticketService.claimTicket(id, agent);
  res.json(ticket);
};

export const assignTicket = async (req: AuthRequest, res: Response) => {
  const { id } = idParamsSchema.parse(req.params);
  const validatedData = assignTicketSchema.parse(req.body);
  const admin = requireUser(req);

  let agent: User | null = null;
  if (validatedData.agentId !== null) {
    const userRepository = AppDataSource.getRepository(User);
    agent = await userRepository.findOneBy({ id: validatedData.agentId });
    if (!agent || agent.role !== UserRole.AGENT) {
      throw new BusinessRuleError('Solo se puede asignar tickets a usuarios con rol AGENTE');
    }
  }

  const ticket = await ticketService.assignTicket(id, agent, admin);
  res.json(ticket);
};
