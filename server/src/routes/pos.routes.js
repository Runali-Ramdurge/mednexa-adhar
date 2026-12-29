import { Router } from 'express';
import {
  calculatePosBill,
  completePosSale,
  getPosSales,
  getPosSaleById,
  processSaleRefund,
} from '../controllers/pos.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireIdempotency } from '../middleware/idempotency.js';

const router = Router();

router.use(authenticate, authorize('STORE_ADMIN'));

router.post('/calculate', calculatePosBill);
router.post('/checkout', requireIdempotency, completePosSale);
router.get('/sales', getPosSales);
router.get('/sales/:id', getPosSaleById);
router.post('/sales/:id/refund', processSaleRefund);

export default router;
