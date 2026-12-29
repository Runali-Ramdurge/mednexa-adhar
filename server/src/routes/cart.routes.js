import { Router } from 'express';
import {
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} from '../controllers/cart.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', getCart);
router.post('/items', updateCartItem);
router.delete('/items/:medicineId', removeCartItem);
router.delete('/', clearCart);

export default router;
