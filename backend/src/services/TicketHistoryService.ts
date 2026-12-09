import { AppDataSource } from '../config/database.js';
import { TicketHistory } from '../entities/TicketHistory.js';
import type { Repository, FindManyOptions } from 'typeorm';
import { Between, Like } from 'typeorm';
import type { AuditQuery } from '../validations/AuditValidation.js';

export class TicketHistoryService {
  private repository: Repository<TicketHistory>;

  constructor() {
    this.repository = AppDataSource.getRepository(TicketHistory);
  }

  async getTicketHistory(ticketId: number): Promise<TicketHistory[]> {
    return await this.repository.find({
      where: { ticket: { id: ticketId } },
      relations: ['changedBy', 'ticket'],
      order: { createdAt: 'DESC' },
    });
  }

  async getGlobalAudit(filters?: AuditQuery): Promise<TicketHistory[]> {
    const queryOptions: FindManyOptions<TicketHistory> = {
      relations: ['changedBy', 'ticket'],
      order: { createdAt: 'DESC' },
      where: {},
    };

    if (filters) {
      if (filters.userId) {
        queryOptions.where = {
          ...(queryOptions.where as object),
          changedBy: { id: filters.userId },
        };
      }
      if (filters.field) {
        queryOptions.where = {
          ...(queryOptions.where as object),
          field: Like(`%${filters.field}%`),
        };
      }
      if (filters.startDate && filters.endDate) {
        queryOptions.where = {
          ...(queryOptions.where as object),
          createdAt: Between(filters.startDate, filters.endDate),
        };
      } else if (filters.startDate) {
        // Si solo hay fecha de inicio, buscamos desde esa fecha hasta hoy
        queryOptions.where = {
          ...(queryOptions.where as object),
          createdAt: Between(filters.startDate, new Date()),
        };
      }
    }

    return await this.repository.find(queryOptions);
  }
}

export const ticketHistoryService = new TicketHistoryService();
