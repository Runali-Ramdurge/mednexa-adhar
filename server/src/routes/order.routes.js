import { Router } from 'express';
import {
  createCheckoutOrder,
  getMyOrders,
  trackOrder,
  getOrderById,
  getAllOrdersAdmin,
  updateOrderStatusAdmin,
  cancelOrder,
  getDeliveryQuote,
} from '../controllers/order.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireIdempotency } from '../middleware/idempotency.js';

const router = Router();

router.use(authenticate);

router.post('/delivery-quote', getDeliveryQuote);

// Customer endpoints
router.post('/checkout', requireIdempotency, createCheckoutOrder);
router.get('/my', getMyOrders);
router.get('/track/:orderNumber', trackOrder);
router.post('/:id/cancel', cancelOrder);
router.get('/:id', getOrderById);

// Admin endpoints
router.get('/', authorize('STORE_ADMIN'), getAllOrdersAdmin);
router.patch('/:id/status', authorize('STORE_ADMIN'), updateOrderStatusAdmin);

export default router;
