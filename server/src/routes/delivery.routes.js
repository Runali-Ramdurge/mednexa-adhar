import { Router } from 'express';
import {
  createDeliveryPerson,
  getDeliveryPersonnel,
  toggleDeliveryPersonStatus,
  assignOrderToDelivery,
  getMyDeliveries,
  getMyDeliveryDetails,
  confirmPickup,
  markOutForDelivery,
  verifyDeliveryOtp,
  reportFailedDelivery,
  reportDeliveryLocation,
} from '../controllers/delivery.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Store Admin delivery management routes
router.post('/personnel', authorize('STORE_ADMIN'), createDeliveryPerson);
router.get('/personnel', authorize('STORE_ADMIN'), getDeliveryPersonnel);
router.patch('/personnel/:id/status', authorize('STORE_ADMIN'), toggleDeliveryPersonStatus);
router.post('/assign', authorize('STORE_ADMIN'), assignOrderToDelivery);

// Delivery Person operations
router.get('/my-deliveries', authorize('DELIVERY_PERSON'), getMyDeliveries);
router.get('/my-deliveries/:orderId', authorize('DELIVERY_PERSON'), getMyDeliveryDetails);
router.patch('/:orderId/pickup', authorize('DELIVERY_PERSON'), confirmPickup);
router.patch('/:orderId/out-for-delivery', authorize('DELIVERY_PERSON'), markOutForDelivery);
router.post('/:orderId/verify-otp', authorize('DELIVERY_PERSON'), verifyDeliveryOtp);
router.post('/:orderId/report-failed', authorize('DELIVERY_PERSON'), reportFailedDelivery);
router.post('/:orderId/location', authorize('DELIVERY_PERSON'), reportDeliveryLocation);

export default router;
