import 'reflect-metadata';
import express, { type Express } from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import { errorHandler } from './middlewares/ErrorHandler.js';
import { env } from './config/env.js';

/**
 * Construye la aplicación Express sin abrir puertos ni conectar a la BD,
 * para poder usarla tanto en el servidor como en los tests (Supertest).
 */
export function createApp(): Express {
  const app = express();

  // Confiar en el proxy inverso (Nginx)
  app.set('trust proxy', 1);

  // CORS: solo el frontend configurado (FRONTEND_URL) recibe cabeceras CORS;
  // cualquier otro origen no recibe ninguna (ni siquiera Allow-Credentials).
  app.use(
    cors((req, callback) => {
      const allowed = req.headers.origin === env.FRONTEND_URL;
      callback(null, allowed ? { origin: true, credentials: true } : { origin: false });
    }),
  );

  // Middleware para parsear JSON
  app.use(express.json());

  // Registro de rutas
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/tickets', ticketRoutes);
  app.use('/api/audit', auditRoutes);

  // Ruta de salud del sistema
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Middleware de manejo de errores centralizado
  app.use(errorHandler);

  return app;
}
