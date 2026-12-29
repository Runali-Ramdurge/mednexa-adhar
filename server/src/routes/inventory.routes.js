import { Router } from 'express';
import {
  getBatches,
  getNearExpiryBatches,
  getLowStockMedicines,
  adjustStock,
  getInventoryTransactions,
} from '../controllers/inventory.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('STORE_ADMIN'));

router.get('/batches', getBatches);
router.get('/near-expiry', getNearExpiryBatches);
router.get('/low-stock', getLowStockMedicines);
router.post('/adjustments', adjustStock);
router.get('/transactions', getInventoryTransactions);

export default router;
