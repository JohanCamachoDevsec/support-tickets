import { Router } from 'express';
import * as ticketHistoryController from '../controllers/TicketHistoryController.js';
import { authenticate, authorize } from '../middlewares/AuthMiddleware.js';
import { UserRole } from '../entities/User.js';

const router = Router();

router.use(authenticate);
router.use(authorize([UserRole.ADMIN]));

router.get('/', ticketHistoryController.getGlobalAudit);

export default router;
