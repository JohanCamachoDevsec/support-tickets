import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import type { User } from './User.js';
import type { Ticket } from './Ticket.js';

@Entity()
export class TicketComment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('text')
  content!: string;

  @Column({ type: 'boolean', default: false })
  isInternal!: boolean;

  @ManyToOne('User', (user: User) => user.comments)
  author!: Relation<User>;

  @ManyToOne('Ticket', (ticket: Ticket) => ticket.comments)
  ticket!: Relation<Ticket>;

  @CreateDateColumn()
  createdAt!: Date;
}
