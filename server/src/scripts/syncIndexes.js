import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const modelsDir = path.resolve(__dirname, '../models');

const syncAllIndexes = async () => {
  try {
    await connectDB();

    const modelFiles = fs
      .readdirSync(modelsDir)
      .filter((file) => file.endsWith('.js'))
      .sort();

    for (const file of modelFiles) {
      await import(pathToFileURL(path.join(modelsDir, file)).href);
    }

    const modelNames = mongoose.modelNames().sort();
    for (const name of modelNames) {
      const model = mongoose.model(name);
      const dropped = await model.syncIndexes();
      logger.info(`Synced indexes for ${name}`, { dropped });
    }

    logger.info(`Completed index sync for ${modelNames.length} models.`);
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    logger.error('Failed to sync MongoDB indexes', { error: error.message });
    await disconnectDB();
    process.exit(1);
  }
};

syncAllIndexes();
