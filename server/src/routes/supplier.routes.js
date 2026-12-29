import { Router } from 'express';
import {
  getSuppliers,
  createSupplier,
  updateSupplier,
} from '../controllers/supplier.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('STORE_ADMIN'));
router.get('/', getSuppliers);
router.post('/', createSupplier);
router.put('/:id', updateSupplier);

export default router;
