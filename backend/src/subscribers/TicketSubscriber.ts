import {
  type EntityManager,
  type EntitySubscriberInterface,
  EventSubscriber,
  type UpdateEvent,
} from 'typeorm';
import { Ticket } from '../entities/Ticket.js';
import { TicketHistory } from '../entities/TicketHistory.js';
import { User } from '../entities/User.js';

type AgentRef = { id: number | null; name?: string } | null | undefined;

/**
 * Suscriptor para registrar cambios de estado, prioridad y agente asignado en un historial.
 *
 * Solo se dispara con `save()`: los UPDATE vía query builder (p. ej. el claim)
 * deben escribir su propia entrada de historial.
 */
@EventSubscriber()
export class TicketSubscriber implements EntitySubscriberInterface<Ticket> {
  listenTo() {
    return Ticket;
  }

  async afterUpdate(event: UpdateEvent<Ticket>): Promise<void> {
    const { entity, databaseEntity, manager } = event;

    if (!entity || !databaseEntity) return;

    const changes: TicketHistory[] = [];

    if (entity.status !== undefined && entity.status !== databaseEntity.status) {
      changes.push(this.createHistoryEntry(event, 'status', databaseEntity.status, entity.status));
    }

    // Comparamos la prioridad
    if (entity.priority !== undefined && entity.priority !== databaseEntity.priority) {
      changes.push(
        this.createHistoryEntry(event, 'priority', databaseEntity.priority, entity.priority),
      );
    }

    // Comparamos el agente asignado por id. TypeORM carga la relación en
    // `databaseEntity` solo como `{ id }`, y como `{ id: null }` si la FK es NULL
    // (nunca como null), así que normalizamos y resolvemos los nombres.
    if (entity.assignedTo !== undefined) {
      const oldAgent: AgentRef = databaseEntity.assignedTo;
      const newAgent: AgentRef = entity.assignedTo;
      if ((oldAgent?.id ?? null) !== (newAgent?.id ?? null)) {
        const [oldName, newName] = await Promise.all([
          this.resolveAgentName(manager, oldAgent),
          this.resolveAgentName(manager, newAgent),
        ]);
        changes.push(this.createHistoryEntry(event, 'assignedTo', oldName, newName));
      }
    }

    if (changes.length > 0) {
      await manager.save(changes);
    }
  }

  /**
   * Devuelve el nombre del agente, o null si el ticket queda sin asignar.
   */
  private async resolveAgentName(manager: EntityManager, agent: AgentRef): Promise<string | null> {
    // `{ id: null }` no debe llegar a findOneBy: TypeORM ignora la condición y devolvería
    // el primer usuario de la tabla.
    if (agent?.id == null) return null;
    if (agent.name) return agent.name;
    const user = await manager.findOneBy(User, { id: agent.id });
    return user?.name ?? `#${agent.id}`;
  }

  /**
   * Helper para instanciar un registro de historial con los metadatos correspondientes.
   */
  private createHistoryEntry(
    event: UpdateEvent<Ticket>,
    field: string,
    oldValue: string | null,
    newValue: string | null,
  ): TicketHistory {
    const history = new TicketHistory();
    history.field = field;
    history.oldValue = oldValue;
    history.newValue = newValue;
    history.ticket = event.databaseEntity;

    // Como se determina quién hizo el cambio:
    // El usuario pasado explícitamente en la propiedad transitoria 'updatedBy'.
    // En el caso de que no usamos el creador original.
    history.changedBy = (event.entity as Ticket).updatedBy || event.databaseEntity.createdBy;

    return history;
  }
}
