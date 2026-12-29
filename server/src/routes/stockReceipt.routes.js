import { Router } from 'express';
import {
  createStockReceipt,
  getStockReceipts,
  getStockReceiptById,
} from '../controllers/stockReceipt.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('STORE_ADMIN'));

router.post('/', createStockReceipt);
router.get('/', getStockReceipts);
router.get('/:id', getStockReceiptById);

export default router;
