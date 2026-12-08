import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { IsNotEmpty, IsBoolean } from 'class-validator';
import type { Relation } from 'typeorm';
import type { User } from './User.js';
import type { Ticket } from './Ticket.js';

/**
 * Entidad que representa un comentario en un ticket.
 * Se incluye la funcionalidad de comentarios internos/ocultos entre agentes.
 */
@Entity()
export class TicketComment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('text')
  @IsNotEmpty({ message: 'El contenido del comentario no puede estar vacío' })
  content!: string;

  @Column({ type: 'boolean', default: false })
  @IsBoolean({ message: 'El campo isInternal debe ser booleano' })
  isInternal!: boolean;

  @ManyToOne('User', (user: User) => user.comments)
  author!: Relation<User>;

  @ManyToOne('Ticket', (ticket: Ticket) => ticket.comments)
  ticket!: Relation<Ticket>;

  @CreateDateColumn()
  createdAt!: Date;
}
