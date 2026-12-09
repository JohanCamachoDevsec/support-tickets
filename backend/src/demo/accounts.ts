import { UserRole } from '../entities/User.js';

/**
 * Cuentas públicas de la demo. Las credenciales son fijas a propósito: se publican
 * en el README y en la pantalla de login, y `npm run seed:demo` las crea o restaura.
 */
export const DEMO_PASSWORD = 'Demo1234!';

export const DEMO_ACCOUNTS = [
  { name: 'Carla Cliente', email: 'cliente@demo.example.com', role: UserRole.CLIENT },
  { name: 'Andrés Agente', email: 'agente@demo.example.com', role: UserRole.AGENT },
  { name: 'Ana Admin', email: 'admin@demo.example.com', role: UserRole.ADMIN },
] as const;

export function isDemoEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return DEMO_ACCOUNTS.some((account) => account.email === normalized);
}
