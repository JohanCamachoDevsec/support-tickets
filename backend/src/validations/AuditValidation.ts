import { z } from 'zod';

const isoDate = z.iso
  .date({ error: 'La fecha debe tener formato AAAA-MM-DD' })
  .transform((value) => new Date(value));

export const auditQuerySchema = z.object({
  userId: z.coerce
    .number({ error: 'El ID de usuario debe ser un número' })
    .int({ error: 'El ID de usuario debe ser un entero' })
    .positive({ error: 'El ID de usuario debe ser positivo' })
    .optional(),
  field: z.string().optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
});

export type AuditQuery = z.infer<typeof auditQuerySchema>;
