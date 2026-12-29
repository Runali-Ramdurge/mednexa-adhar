import { Router } from 'express';
import {
  getStoreSettings,
  updateStoreSettings,
  getIntegrationsStatus,
  getAuditLogs,
} from '../controllers/settings.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Publicly readable store settings (hours, contact, address)
router.get('/', getStoreSettings);

// Store Admin endpoints
router.put('/', authenticate, authorize('STORE_ADMIN'), updateStoreSettings);
router.get('/integrations', authenticate, authorize('STORE_ADMIN'), getIntegrationsStatus);
router.get('/audit-logs', authenticate, authorize('STORE_ADMIN'), getAuditLogs);

export default router;
