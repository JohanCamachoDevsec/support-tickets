import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  type Relation,
} from 'typeorm';
import type { User } from './User.js';
import type { Ticket } from './Ticket.js';

@Entity()
export class TicketHistory {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar' })
  field!: string;

  @Column({ type: 'varchar', nullable: true })
  oldValue!: string | null;

  @Column({ type: 'varchar', nullable: true })
  newValue!: string | null;

  @ManyToOne('User', (user: User) => user.historyActions) // 👈 string
  changedBy!: Relation<User>; // 👈 Relation<>

  @ManyToOne('Ticket', (ticket: Ticket) => ticket.history) // 👈 string
  ticket!: Relation<Ticket>; // 👈 Relation<>

  @CreateDateColumn()
  createdAt!: Date;
}
