// Demo pública: el backend (DEMO_MODE) solo acepta estas cuentas, creadas con `npm run seed:demo`.
export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export const DEMO_PASSWORD = 'Demo1234!';

export const DEMO_ACCOUNTS = [
  { label: 'Cliente', email: 'cliente@demo.example.com' },
  { label: 'Agente', email: 'agente@demo.example.com' },
  { label: 'Admin', email: 'admin@demo.example.com' },
] as const;
