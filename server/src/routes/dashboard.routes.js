import { Router } from 'express';
import {
  getAdminDashboardMetrics,
  getSalesReport,
} from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('STORE_ADMIN'));

router.get('/metrics', getAdminDashboardMetrics);
router.get('/reports/sales', getSalesReport);

export default router;
