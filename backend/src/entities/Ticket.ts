import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  type Relation,
} from 'typeorm';
import type { User } from './User.js';
import type { TicketComment } from './TicketComment.js';
import type { TicketHistory } from './TicketHistory.js';
/**
 * Estados posibles.
 */
export enum TicketStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  CLOSED = 'CLOSED',
  REOPENED = 'REOPENED',
}

/**
 * Prioridades posibles.
 */
export enum TicketPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

/**
 * Entidad que representa un ticket.
 * Con Enums para estados y prioridades.
 */
@Entity()
export class Ticket {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar' })
  title!: string;

  @Column('text')
  description!: string;

  @Column({
    type: 'enum',
    enum: TicketStatus,
    default: TicketStatus.OPEN,
  })
  status!: TicketStatus;

  @Column({
    type: 'enum',
    enum: TicketPriority,
    default: TicketPriority.MEDIUM,
  })
  priority!: TicketPriority;

  @ManyToOne('User', (user: User) => user.createdTickets)
  createdBy!: Relation<User>; // 👈

  @ManyToOne('User', (user: User) => user.assignedTickets, { nullable: true })
  assignedTo!: Relation<User> | null; // 👈

  @OneToMany('TicketComment', (comment: TicketComment) => comment.ticket)
  comments!: Relation<TicketComment[]>; // 👈

  @OneToMany('TicketHistory', (history: TicketHistory) => history.ticket)
  history!: Relation<TicketHistory[]>; // 👈

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  /**
   * Propiedad para pasar el usuario que realiza el cambio al TicketSubscriber.
   */
  updatedBy?: User;
}
