import { Router } from 'express';
import {
  getInvoiceById,
  getInvoicesList,
  printInvoiceHtml,
} from '../controllers/invoice.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Store Admin lists all invoices
router.get('/', authorize('STORE_ADMIN'), getInvoicesList);

// Authorized customer or admin views specific invoice
router.get('/:id', getInvoiceById);
router.get('/:id/print', printInvoiceHtml);

export default router;
