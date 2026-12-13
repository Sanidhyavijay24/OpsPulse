/**
 * @file health.routes.js
 * @description Health check route reporting API and MongoDB connection status
 * @module backend/routes
 */

import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

router.get('/', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

export default router;
