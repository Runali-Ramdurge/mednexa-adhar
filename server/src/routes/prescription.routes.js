import { Router } from 'express';
import {
  uploadPrescription as uploadController,
  getMyPrescriptions,
  getPendingPrescriptions,
  reviewPrescription,
  getPrescriptionFile,
} from '../controllers/prescription.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadPrescription } from '../middleware/upload.js';

const router = Router();

router.use(authenticate);

// Customer endpoints
router.post('/upload', uploadPrescription.single('prescription'), uploadController);
router.get('/my', getMyPrescriptions);

// Private file stream
router.get('/:id/file', getPrescriptionFile);

// Admin endpoints
router.get('/', authorize('STORE_ADMIN'), getPendingPrescriptions);
router.patch('/:id/review', authorize('STORE_ADMIN'), reviewPrescription);

export default router;
