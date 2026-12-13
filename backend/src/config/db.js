/**
 * @file db.js
 * @description MongoDB connection helper with pooling and graceful disconnect
 * @module backend/config
 */

import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

/**
 * Connects Mongoose to MongoDB with connection pooling.
 * @param {string} [uri] - Optional override URI (used in tests/benchmarks)
 */
export async function connectDB(uri = env.mongodbUri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not configured. Set it in backend/.env');
  }

  // Fallback to public DNS for mongodb+srv:// when local router/ISP DNS refuses SRV lookups
  if (uri.startsWith('mongodb+srv://')) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    maxPoolSize: env.mongodbMaxPoolSize,
    serverSelectionTimeoutMS: 5000,
  });

  logger.info('Connected to MongoDB', {
    poolSize: env.mongodbMaxPoolSize,
  });
}

/**
 * Closes the active Mongoose connection.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
