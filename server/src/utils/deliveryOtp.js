import crypto from 'crypto';
import { env } from '../config/env.js';

const key = crypto.createHash('sha256').update(env.JWT_SECRET).digest();

export const createDeliveryOtp = () => {
  const value = String(crypto.randomInt(100000, 1000000));
  const codeHash = crypto.createHash('sha256').update(value).digest('hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encryptedCode = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]).toString('base64');
  return {
    value,
    codeHash,
    encryptedCode,
    encryptionIv: iv.toString('base64'),
    encryptionTag: cipher.getAuthTag().toString('base64'),
  };
};

export const decryptDeliveryOtp = (otpData) => {
  if (!otpData?.encryptedCode || !otpData.encryptionIv || !otpData.encryptionTag) return otpData?.code || null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(otpData.encryptionIv, 'base64'));
    decipher.setAuthTag(Buffer.from(otpData.encryptionTag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(otpData.encryptedCode, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
};

export const verifyDeliveryOtp = (candidate, otpData) => {
  const expectedHash = otpData?.codeHash || (otpData?.code ? crypto.createHash('sha256').update(otpData.code).digest('hex') : null);
  if (!expectedHash || !/^\d{6}$/.test(String(candidate || ''))) return false;
  const actual = Buffer.from(crypto.createHash('sha256').update(String(candidate)).digest('hex'));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

export const ensureDeliveryOtp = (order) => {
  if (!order?.assignedDeliveryPerson || !['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(order.deliveryStatus)) return false;
  if (order.deliveryOtp?.codeHash || order.deliveryOtp?.encryptedCode || order.deliveryOtp?.code) return false;
  const generated = createDeliveryOtp();
  order.deliveryOtp = {
    codeHash: generated.codeHash,
    encryptedCode: generated.encryptedCode,
    encryptionIv: generated.encryptionIv,
    encryptionTag: generated.encryptionTag,
    attempts: 0,
    maxAttempts: 5,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };
  return true;
};
