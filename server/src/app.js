import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';

import { env } from './config/env.js';
import { checkDBHealth } from './config/db.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';

// Route imports
import authRoutes from './routes/auth.routes.js';
import categoryRoutes from './routes/category.routes.js';
import supplierRoutes from './routes/supplier.routes.js';
import medicineRoutes from './routes/medicine.routes.js';
import inventoryRoutes from './routes/inventory.routes.js';
import stockReceiptRoutes from './routes/stockReceipt.routes.js';
import posRoutes from './routes/pos.routes.js';
import invoiceRoutes from './routes/invoice.routes.js';
import cartRoutes from './routes/cart.routes.js';
import prescriptionRoutes from './routes/prescription.routes.js';
import orderRoutes from './routes/order.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import deliveryRoutes from './routes/delivery.routes.js';
import reviewRoutes from './routes/review.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import settingsRoutes from './routes/settings.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const allowedOrigins = env.NODE_ENV === 'production'
  ? [env.CLIENT_URL]
  : [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'];

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS configuration
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'x-razorpay-signature'],
  })
);

// Global rate limiter
app.use('/api', apiLimiter);

// Body parsers
// Razorpay signs the exact raw request bytes. This route must run before express.json().
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static catalog uploads ONLY (prescriptions are strictly NOT served statically)
app.use('/uploads/catalog', express.static(path.join(env.UPLOAD_DIR, 'catalog')));

// Health check endpoint
app.get(['/health', '/api/health'], (req, res) => {
  const dbHealth = checkDBHealth();
  const response = {
    status: dbHealth.status === 'healthy' ? 'ok' : 'degraded',
    service: 'Adhar Generic Medicine Store Pharmacy Platform API',
    timestamp: new Date().toISOString(),
  };
  if (env.NODE_ENV !== 'production') {
    response.uptimeSeconds = Math.floor(process.uptime());
    response.database = dbHealth;
    response.environment = env.NODE_ENV;
  }
  res.json(response);
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/stock-receipts', stockReceiptRoutes);
app.use('/api/pos', posRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/settings', settingsRoutes);

// Catch-all 404 for unmapped routes
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized error handler
app.use(errorHandler);

export default app;
