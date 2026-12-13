/**
 * @file seed.js
 * @description Seeds MongoDB Atlas with realistic Runbooks and Incidents for local dev & demos
 * @module backend/scripts
 */

import { connectDB, disconnectDB } from '../config/db.js';
import { Runbook } from '../models/runbook.model.js';
import { Incident } from '../models/incident.model.js';

async function seed() {
  await connectDB();

  const shouldReset = process.argv.includes('--reset');
  const existingCount = await Incident.countDocuments();
  if (existingCount > 0 && !shouldReset) {
    console.log(`Database already has ${existingCount} incidents. Pass --reset to wipe and re-seed.`);
    await disconnectDB();
    return;
  }

  await Promise.all([Incident.deleteMany({}), Runbook.deleteMany({})]);

  const runbooks = await Runbook.insertMany([
    {
      title: 'Auth Redis Connection Pool Exhaustion',
      service: 'auth-api',
      summary: 'Mitigates Redis client timeouts and 502s during token verification spikes.',
      steps: [
        'Inspect Redis connected_clients and memory fragmentation via metrics dashboard.',
        'Increase pool max connections in auth-api config and trigger rolling restart.',
        'Verify p95 auth latency drops below 80ms.',
      ],
      tags: ['redis', 'auth', 'latency'],
    },
    {
      title: 'Orders DB Slow Query & Lock Contention',
      service: 'orders-api',
      summary: 'Resolves 504 gateway timeouts caused by long-running write locks.',
      steps: [
        'Identify blocking queries in primary database.',
        'Terminate stale analytical queries exceeding 30s.',
        'Confirm checkout error rate returns below 0.1%.',
      ],
      tags: ['database', 'orders', '504'],
    },
  ]);

  const now = Date.now();
  await Incident.insertMany([
    {
      title: 'Elevated 502 errors on /oauth/token',
      description: 'Auth API returning 502 Bad Gateway for ~12% of token refresh requests in ap-south-1.',
      service: 'auth-api',
      severity: 'P1',
      status: 'identified',
      runbookId: runbooks[0]._id,
      timeline: [
        {
          message: 'Alert triggered: 5xx rate > 5% on auth-api.',
          author: 'alertmanager',
          statusSnapshot: 'investigating',
          createdAt: new Date(now - 25 * 60000),
        },
        {
          message: 'Isolated to Redis connection pool saturation after traffic surge.',
          author: 'sanidhya',
          statusSnapshot: 'identified',
          createdAt: new Date(now - 10 * 60000),
        },
      ],
    },
    {
      title: 'Orders checkout latency spike (p95 > 4s)',
      description: 'Customers experiencing slow checkout confirmation on POST /api/orders.',
      service: 'orders-api',
      severity: 'P2',
      status: 'monitoring',
      runbookId: runbooks[1]._id,
      timeline: [
        {
          message: 'Incident opened from SLO burn-rate alert.',
          author: 'sanidhya',
          statusSnapshot: 'investigating',
          createdAt: new Date(now - 50 * 60000),
        },
        {
          message: 'Terminated unindexed reporting query and scaled read replica.',
          author: 'sanidhya',
          statusSnapshot: 'monitoring',
          createdAt: new Date(now - 15 * 60000),
        },
      ],
    },
    {
      title: 'Webhook retry queue backlog',
      description: 'Outbound webhook delivery delayed by 3 minutes due to downstream partner timeout.',
      service: 'webhooks',
      severity: 'P3',
      status: 'resolved',
      resolvedAt: new Date(now - 5 * 60000),
      createdAt: new Date(now - 45 * 60000),
      timeline: [
        {
          message: 'Queue depth exceeded 5,000 jobs.',
          author: 'on-call-engineer',
          statusSnapshot: 'investigating',
          createdAt: new Date(now - 45 * 60000),
        },
        {
          message: 'Partner endpoint recovered; queue drained to 0.',
          author: 'on-call-engineer',
          statusSnapshot: 'resolved',
          createdAt: new Date(now - 5 * 60000),
        },
      ],
    },
  ]);

  console.log('Seeded 2 runbooks and 3 incidents into MongoDB Atlas.');
  await disconnectDB();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
