import { AuditLog } from '../models/AuditLog.js';
import { logger } from './logger.js';

export const logAudit = async (req, { action, resourceType, resourceId = '', details = {} }) => {
  try {
    const actor = req?.user?._id || null;
    const role = req?.user?.role || 'ANONYMOUS';
    const ipAddress = req?.ip || req?.headers['x-forwarded-for'] || req?.socket?.remoteAddress || '';
    const userAgent = req?.headers['user-agent'] || '';

    await AuditLog.create({
      actor,
      role,
      action,
      resourceType,
      resourceId,
      ipAddress,
      userAgent,
      details,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Failed to create audit log', { error: error.message, action, resourceType });
  }
};
