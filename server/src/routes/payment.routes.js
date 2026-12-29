import { Router } from 'express';
import {
  getGatewayConfig,
  createPaymentOrder,
  verifyPayment,
  handleRazorpayWebhook,
  processOnlineRefund,
  collectCashOnDelivery,
} from '../controllers/payment.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireIdempotency } from '../middleware/idempotency.js';

const router = Router();

// Public config status
router.get('/config-status', getGatewayConfig);

// Webhook endpoint (unauthenticated, signature checked internally)
router.post('/webhook', handleRazorpayWebhook);

// Customer endpoints
router.post('/create-order', authenticate, createPaymentOrder);
router.post('/verify', authenticate, requireIdempotency, verifyPayment);
router.post('/cod/collect', authenticate, authorize('DELIVERY_PERSON'), requireIdempotency, collectCashOnDelivery);

// Admin refund endpoint
router.post('/refund', authenticate, authorize('STORE_ADMIN'), requireIdempotency, processOnlineRefund);

export default router;
