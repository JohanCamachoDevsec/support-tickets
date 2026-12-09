import { z } from 'zod';

export const idParamsSchema = z.object({
  id: z.coerce
    .number({ error: 'El ID debe ser un número' })
    .int({ error: 'El ID debe ser un entero' })
    .positive({ error: 'El ID debe ser positivo' }),
});
