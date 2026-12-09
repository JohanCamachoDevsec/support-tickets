import { rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/AppError.js';

/** Intentos de login permitidos por IP dentro de la ventana. */
export const LOGIN_MAX_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

/**
 * Limita los intentos de login por IP para frenar ataques de fuerza bruta.
 * Al superar el límite delega en el errorHandler para responder 429 con el
 * formato de error estándar.
 */
export const loginRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: LOGIN_MAX_ATTEMPTS,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(
      new AppError(
        'Demasiados intentos de inicio de sesión. Inténtalo de nuevo más tarde.',
        429,
        'TOO_MANY_REQUESTS',
      ),
    );
  },
});
