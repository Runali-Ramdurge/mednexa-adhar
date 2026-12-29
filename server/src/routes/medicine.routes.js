import { Router } from 'express';
import {
  getMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  toggleMedicineStatus,
  uploadMedicineImage,
} from '../controllers/medicine.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadCatalogImage } from '../middleware/upload.js';

const router = Router();

// Publicly accessible with optional authentication to detect STORE_ADMIN
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authenticate(req, res, next);
  }
  next();
};

router.get('/', optionalAuth, getMedicines);
router.get('/:id', optionalAuth, getMedicineById);

// Admin-only endpoints
router.post('/', authenticate, authorize('STORE_ADMIN'), createMedicine);
router.put('/:id', authenticate, authorize('STORE_ADMIN'), updateMedicine);
router.patch('/:id/status', authenticate, authorize('STORE_ADMIN'), toggleMedicineStatus);
router.post(
  '/upload-image',
  authenticate,
  authorize('STORE_ADMIN'),
  uploadCatalogImage.single('image'),
  uploadMedicineImage
);

export default router;
