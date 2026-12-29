import { Router } from 'express';
import {
  submitReview,
  getMedicineReviews,
  getAdminReviews,
  moderateReview,
} from '../controllers/review.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Publicly readable medicine reviews
router.get('/medicine/:medicineId', getMedicineReviews);

// Customer submits review for their delivered purchase
router.post('/', authenticate, submitReview);

// Store Admin review moderation
router.get('/admin', authenticate, authorize('STORE_ADMIN'), getAdminReviews);
router.patch('/:id/moderate', authenticate, authorize('STORE_ADMIN'), moderateReview);

export default router;
