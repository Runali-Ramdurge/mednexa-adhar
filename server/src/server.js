import http from 'http';
import app from './app.js';
import { env, validateEnvironment } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initSockets } from './sockets/index.js';
import { logger } from './utils/logger.js';

const httpServer = http.createServer(app);

// Initialize Socket.IO
initSockets(httpServer);

const startServer = async () => {
  try {
    const environmentStatus = validateEnvironment();
    if (!environmentStatus.valid) {
      const message = `Environment validation failed: ${environmentStatus.errors.join(' ')}`;
      if (env.NODE_ENV === 'production') throw new Error(message);
      logger.warn(message);
    }
    await connectDB();

    // Omit explicit host so Node listens dual-stack (IPv4 + IPv6) where supported,
    // which is required for Railway private networking (*.railway.internal).
    httpServer.listen(env.PORT, () => {
      logger.info(`====================================================`);
      logger.info(` Adhar Generic Medicine Store server running in [${env.NODE_ENV}] mode`);
      logger.info(` HTTP Port:    http://localhost:${env.PORT}`);
      logger.info(` Health Check: http://localhost:${env.PORT}/health`);
      logger.info(` Client Origin: ${env.CLIENT_URL}`);
      logger.info(`====================================================`);
    });

    const shutdown = async (signal) => {
      logger.info(`Received ${signal}. Shutting down gracefully...`);
      httpServer.close(async () => {
        logger.info('HTTP server closed.');
        await disconnectDB();
        process.exit(0);
      });

      // Force shutdown after 10s if hanging
      setTimeout(() => {
        logger.error('Could not close connections in time, forcefully shutting down');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start Adhar Generic Medicine Store server', { error: error.message });
    process.exit(1);
  }
};

startServer();

export { httpServer };
