import { Router } from 'express';
import * as authController from '../controllers/AuthController.js';
import { authenticate } from '../middlewares/AuthMiddleware.js';
import { loginRateLimit } from '../middlewares/RateLimit.js';
import { blockInDemoMode } from '../middlewares/DemoMode.js';

const router = Router();

router.post('/register', blockInDemoMode, authController.register);
router.post('/login', loginRateLimit, authController.login);

router.get('/me', authenticate, authController.getMe);

export default router;
