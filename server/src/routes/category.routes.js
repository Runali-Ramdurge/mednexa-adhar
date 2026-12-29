import { Router } from 'express';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  uploadCategoryImage,
} from '../controllers/category.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadCatalogImage } from '../middleware/upload.js';

const router = Router();

router.get('/', getCategories);
router.post('/', authenticate, authorize('STORE_ADMIN'), createCategory);
router.put('/:id', authenticate, authorize('STORE_ADMIN'), updateCategory);
router.delete('/:id', authenticate, authorize('STORE_ADMIN'), deleteCategory);
router.post('/upload-image', authenticate, authorize('STORE_ADMIN'), uploadCatalogImage.single('image'), uploadCategoryImage);

export default router;
