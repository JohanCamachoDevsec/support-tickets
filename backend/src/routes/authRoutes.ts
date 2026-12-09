import { Router } from 'express';
import * as authController from '../controllers/AuthController.js';
import { authenticate } from '../middlewares/AuthMiddleware.js';
import { loginRateLimit } from '../middlewares/RateLimit.js';

const router = Router();

/**
 * Rutas de autenticación pública
 */
router.post('/register', authController.register);
router.post('/login', loginRateLimit, authController.login);

/**
 * Rutas protegida de autenticación
 */
router.get('/me', authenticate, authController.getMe);

/**
 * ruta protegidas por rol
 */

export default router;
