/**
 * @file loadTest.js
 * @description Reproducible Before/After autocannon load benchmark for OpsPulse API
 * @module backend/benchmarks
 */

import express from 'express';
import autocannon from 'autocannon';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../app.js';
import { Incident } from '../models/incident.model.js';
import { getIncidentStats, statsCache } from '../services/incident.service.js';

function runAutocannon(url, duration = 5, connections = 50) {
  return new Promise((resolve, reject) => {
    autocannon({ url, connections, duration }, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });
  });
}

function summarize(label, res) {
  return {
    scenario: label,
    reqPerSecAvg: Math.round(res.requests.average),
    p50Ms: res.latency.p50,
    p95Ms: res.latency.p97_5,
    errors: res.errors + res.non2xx,
  };
}

async function seedMany(count = 500) {
  const statuses = ['investigating', 'identified', 'monitoring', 'resolved'];
  const severities = ['P1', 'P2', 'P3', 'P4'];
  const services = ['auth-api', 'orders-api', 'billing', 'webhooks', 'gateway'];
  const now = Date.now();

  const docs = Array.from({ length: count }, (_, i) => {
    const status = statuses[i % statuses.length];
    return {
      title: `Synthetic Incident #${i + 1}`,
      description: `Load test incident payload #${i + 1} for benchmarking query and aggregation paths.`,
      service: services[i % services.length],
      severity: severities[i % severities.length],
      status,
      resolvedAt: status === 'resolved' ? new Date(now - 60000) : null,
      createdAt: new Date(now - (i + 10) * 60000),
      timeline: [
        {
          message: 'Initial triage entry',
          author: 'bench-bot',
          statusSnapshot: 'investigating',
        },
      ],
    };
  });

  await Incident.insertMany(docs);
}

async function main() {
  process.env.NODE_ENV = 'test';
  process.env.DISABLE_RATE_LIMIT = 'true';

  const mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await seedMany(500);

  const app = createApp();

  // Mount baseline unoptimized routes on a wrapper Express app BEFORE createApp() 404 handler
  const benchHost = express();
  benchHost.get('/api/bench/list-unoptimized', async (_req, res) => {
    const items = await Incident.find({ status: 'investigating', severity: 'P1' }).sort({ createdAt: -1 }).limit(20);
    res.json({ data: items });
  });
  benchHost.get('/api/bench/stats-uncached', async (_req, res) => {
    const data = await getIncidentStats({ bypassCache: true });
    res.json({ data });
  });
  benchHost.use(app);

  const server = benchHost.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Warmup
  await runAutocannon(`${baseUrl}/api/incidents/stats`, 1, 10);

  // Drop custom compound index for baseline list test
  await Incident.collection.dropIndexes();
  const listBefore = await runAutocannon(`${baseUrl}/api/bench/list-unoptimized`, 5, 50);

  // Recreate indexes for optimized list test
  await Incident.syncIndexes();
  const listAfter = await runAutocannon(`${baseUrl}/api/incidents?status=investigating&severity=P1&limit=20`, 5, 50);

  // Stats benchmark: uncached aggregation vs TTL-cached
  statsCache.clear();
  const statsBefore = await runAutocannon(`${baseUrl}/api/bench/stats-uncached`, 5, 50);
  const statsAfter = await runAutocannon(`${baseUrl}/api/incidents/stats`, 5, 50);

  const results = [
    summarize('List Incidents (Unoptimized: no index, full docs)', listBefore),
    summarize('List Incidents (Optimized: compound index + .lean() + projection)', listAfter),
    summarize('Stats Aggregation (Uncached MongoDB $facet)', statsBefore),
    summarize('Stats Aggregation (Optimized: 15s TTL Cache)', statsAfter),
  ];

  console.table(results);

  server.close();
  await disconnectDB();
  await mongod.stop();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
