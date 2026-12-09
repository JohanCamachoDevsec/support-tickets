import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET es obligatorio' })
    .trim()
    .min(1, 'JWT_SECRET no puede estar vacío'),
  FRONTEND_URL: z
    .url({ error: 'FRONTEND_URL debe ser una URL válida (ej. http://localhost:5173)' })
    // El navegador envía el origen sin barra final; normalizamos para que coincida.
    .transform((url) => url.replace(/\/+$/, '')),
  // Demo pública: bloquea registro, creación de usuarios y login de cuentas no-demo.
  DEMO_MODE: z.stringbool({ error: 'DEMO_MODE debe ser true o false' }).default(false),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Valida las variables de entorno. Lanza un error con el detalle de cada
 * variable inválida para que la app no arranque con una configuración insegura.
 */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Configuración de entorno inválida:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const env = parseEnv(process.env);

/** Duración de los tokens JWT, común a registro y login. */
export const JWT_EXPIRES_IN = '24h';
