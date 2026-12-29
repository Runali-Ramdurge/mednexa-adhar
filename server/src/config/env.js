import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Normal mode loads server/.env. Demo mode is explicit and uses a separate
// local file so it cannot silently fall back to the normal database.
const requestedEnvFile = process.env.ADHAR_ENV_FILE;
if (requestedEnvFile) {
  dotenv.config({ path: path.resolve(process.cwd(), requestedEnvFile), override: true });
} else {
  // The project environment file lives at the repository root, three levels
  // above server/src/config. Keep dotenv's cwd fallback for deployments that
  // provide a server-local .env instead.
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
  dotenv.config(); // fallback
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  SERVER_URL: process.env.SERVER_URL || 'http://localhost:5000',
  DELIVERY_ROUTING_URL: process.env.DELIVERY_ROUTING_URL || '',
  DELIVERY_GEOCODING_URL: process.env.DELIVERY_GEOCODING_URL || '',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/adhar',
  // Never fall back to a known secret. Local development must provide this
  // through an ignored environment file just like production.
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  
  // Storage
  UPLOAD_DIR: process.env.UPLOAD_DIR || path.resolve(__dirname, '../../uploads'),
  
  // Razorpay Gateway
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  
  // Email (SMTP)
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  // Support both the canonical name and the name used by .env.example.
  EMAIL_FROM: process.env.EMAIL_FROM || process.env.SMTP_FROM || 'Adhar Generic Medicine Store',

  // WhatsApp Provider
  // Meta's Cloud API calls this value an access token; keep the older name
  // supported for existing deployments.
  WHATSAPP_API_KEY: process.env.WHATSAPP_API_KEY || process.env.WHATSAPP_ACCESS_TOKEN || '',
  WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID || '',

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 mins
  RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX || process.env.RATE_LIMIT_MAX_REQUESTS || '500', 10),
  ENABLE_ADHAR_DEMO_SEED: String(process.env.ENABLE_ADHAR_DEMO_SEED || '').toLowerCase() === 'true',
};

export const isPaymentConfigured = () => {
  return Boolean(
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET &&
    env.RAZORPAY_KEY_ID !== 'rzp_test_placeholder' &&
    !env.RAZORPAY_KEY_ID.includes('placeholder')
  );
};

export const isEmailConfigured = () => {
  if (env.NODE_ENV === 'test') return false;
  return Boolean(
    env.SMTP_HOST &&
    env.SMTP_USER &&
    env.SMTP_PASS &&
    !env.SMTP_HOST.includes('placeholder')
  );
};

export const isWhatsAppConfigured = () => {
  if (env.NODE_ENV === 'test') return false;
  return Boolean(
    env.WHATSAPP_API_KEY &&
    env.WHATSAPP_PHONE_NUMBER_ID &&
    !env.WHATSAPP_API_KEY.includes('placeholder')
  );
};

const isWeakJwtSecret = (secret) => {
  if (!secret || secret.length < 32) return true;
  const normalized = secret.toLowerCase();
  return ['replace_with_', 'changeme', 'placeholder', 'default', 'adhar-super-secure'].some((value) => normalized.includes(value));
};

export const validateEnvironment = ({ strict = env.NODE_ENV === 'production' } = {}) => {
  const errors = [];
  if (isWeakJwtSecret(env.JWT_SECRET)) {
    errors.push('JWT_SECRET must be a random secret of at least 32 characters.');
  }
  if (strict) {
    if (!env.MONGODB_URI || /localhost|127\.0\.0\.1/i.test(env.MONGODB_URI)) {
      errors.push('MONGODB_URI must point to the protected production database.');
    }
    if (!env.CLIENT_URL || !env.CLIENT_URL.startsWith('https://')) {
      errors.push('CLIENT_URL must use HTTPS in production.');
    }
    if (!env.SERVER_URL || !env.SERVER_URL.startsWith('https://')) {
      errors.push('SERVER_URL must use HTTPS in production.');
    }
    if (!path.isAbsolute(env.UPLOAD_DIR)) {
      errors.push('UPLOAD_DIR must be an absolute path in production.');
    }
  }
  return { valid: errors.length === 0, errors };
};
