import { IdempotencyRecord } from '../models/IdempotencyRecord.js';
import { logger } from '../utils/logger.js';

export const requireIdempotency = async (req, res, next) => {
  const idempotencyKey = req.headers['idempotency-key'];

  if (!idempotencyKey) {
    // If no header is provided, continue as normal
    return next();
  }

  try {
    const existing = await IdempotencyRecord.findOne({ key: idempotencyKey });
    if (existing) {
      logger.info(`Idempotent replay served for key: ${idempotencyKey}`);
      return res.status(existing.statusCode).json(existing.responseBody);
    }

    // Intercept response to store result
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      // Only cache successful or intended 2xx responses
      if (res.statusCode >= 200 && res.statusCode < 300) {
        IdempotencyRecord.create({
          key: idempotencyKey,
          path: req.originalUrl,
          statusCode: res.statusCode,
          responseBody: body,
        }).catch((err) => {
          logger.error('Failed to save idempotency record', { error: err.message, key: idempotencyKey });
        });
      }
      return originalJson(body);
    };

    next();
  } catch (error) {
    logger.error('Idempotency middleware error', { error: error.message });
    next();
  }
};
