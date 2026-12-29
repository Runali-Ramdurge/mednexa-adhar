import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let isReplicaSet = false;

export const connectDB = async (uri = env.MONGODB_URI) => {
  try {
    const conn = await mongoose.connect(uri, {
      autoIndex: env.NODE_ENV !== 'production',
      serverSelectionTimeoutMS: 5000,
    });

    logger.info(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);

    // Check if connected instance supports MongoDB transactions (requires replica set)
    try {
      const adminDb = conn.connection.db.admin();
      const status = await adminDb.command({ replSetGetStatus: 1 }).catch(() => null);
      isReplicaSet = Boolean(status && status.ok);
      logger.info(`MongoDB ReplicaSet status: ${isReplicaSet ? 'Supported (Transactions enabled)' : 'Standalone'}`);
    } catch {
      isReplicaSet = false;
    }

    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB runtime error', { error: err.message });
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

    return conn;
  } catch (error) {
    logger.error('MongoDB initial connection failure', { error: error.message });
    throw error;
  }
};

export const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed gracefully');
  } catch (error) {
    logger.error('Error during MongoDB disconnect', { error: error.message });
  }
};

export const checkDBHealth = () => {
  const state = mongoose.connection.readyState;
  const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  return {
    status: state === 1 ? 'healthy' : 'unhealthy',
    readyState: states[state] || 'unknown',
    replicaSet: isReplicaSet,
  };
};

export const hasReplicaSet = () => isReplicaSet;

/**
 * Executes an operation with a transaction when available. Production order,
 * inventory, and payment workflows must not silently downgrade to a
 * non-transactional multi-document operation.
 */
export const withSafeTransaction = async (operation) => {
  if (!isReplicaSet) {
    if (env.NODE_ENV === 'production') {
      const error = new Error('MongoDB replica set is required for production transactional workflows.');
      error.statusCode = 503;
      throw error;
    }
    return await operation(null);
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const result = await operation(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};
