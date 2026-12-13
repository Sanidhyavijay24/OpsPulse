/**
 * @file api.integration.test.js
 * @description End-to-end integration tests for OpsPulse REST API using Supertest & mongodb-memory-server
 * @module backend/tests
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Incident } from '../src/models/incident.model.js';
import { Runbook } from '../src/models/runbook.model.js';
import { statsCache } from '../src/services/incident.service.js';

let mongod;
let app;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  app = createApp();
}, 60000);

afterAll(async () => {
  await disconnectDB();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([Incident.deleteMany({}), Runbook.deleteMany({})]);
  statsCache.clear();
});

describe('Health Endpoint', () => {
  it('GET /api/health returns connected status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });
});

describe('Runbooks API', () => {
  it('creates, lists, updates, and deletes a runbook', async () => {
    const createRes = await request(app)
      .post('/api/runbooks')
      .send({
        title: 'Restart Auth Redis Cluster',
        service: 'auth-api',
        summary: 'Mitigates Redis connection pool exhaustion on auth-api.',
        steps: ['Check Redis memory usage', 'Flush stale sessions', 'Roll pods'],
        tags: ['redis', 'auth'],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.service).toBe('auth-api');
    const id = createRes.body.data._id;

    const listRes = await request(app).get('/api/runbooks?service=auth-api');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const patchRes = await request(app).patch(`/api/runbooks/${id}`).send({ title: 'Updated Redis Runbook' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.title).toBe('Updated Redis Runbook');

    const delRes = await request(app).delete(`/api/runbooks/${id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });

  it('rejects unknown fields with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/runbooks')
      .send({
        title: 'Valid Title',
        service: 'billing',
        summary: 'Valid summary text here.',
        steps: ['Step 1'],
        unexpectedField: 'hack',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });
});

describe('Incidents API & Workflows', () => {
  it('supports full incident lifecycle, timeline updates, and stats caching', async () => {
    const rbRes = await request(app)
      .post('/api/runbooks')
      .send({
        title: 'DB Pool Mitigation',
        service: 'orders-api',
        summary: 'Increase pool size and inspect slow queries.',
        steps: ['Check pg_stat_activity', 'Scale read replica'],
      });
    const runbookId = rbRes.body.data._id;

    // 1. Create incident
    const createRes = await request(app)
      .post('/api/incidents')
      .send({
        title: 'Orders API 504 timeouts',
        description: 'Elevated 504 gateway timeouts on POST /orders endpoint.',
        service: 'orders-api',
        severity: 'P1',
        author: 'sanidhya',
        runbookId,
      });

    expect(createRes.status).toBe(201);
    const incidentId = createRes.body.data._id;
    expect(createRes.body.data.status).toBe('investigating');
    expect(createRes.body.data.timeline).toHaveLength(1);

    // 2. Append timeline entry & transition to identified
    const tlRes = await request(app)
      .post(`/api/incidents/${incidentId}/timeline`)
      .send({
        message: 'Root cause isolated to unindexed query on orders table.',
        author: 'sanidhya',
        status: 'identified',
      });

    expect(tlRes.status).toBe(201);
    expect(tlRes.body.data.status).toBe('identified');
    expect(tlRes.body.data.timeline).toHaveLength(2);
    expect(tlRes.body.data.runbookId.title).toBe('DB Pool Mitigation');

    // 3. Resolve incident
    const resolveRes = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .send({ status: 'resolved', note: 'Index deployed and latency normalized.' });

    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('resolved');
    expect(resolveRes.body.data.resolvedAt).toBeTruthy();

    // 4. Reject invalid transition from resolved -> monitoring
    const badTransition = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .send({ status: 'monitoring' });

    expect(badTransition.status).toBe(400);
    expect(badTransition.body.error).toBe('INVALID_STATUS_TRANSITION');

    // 5. Stats endpoint + TTL cache verification
    const stats1 = await request(app).get('/api/incidents/stats');
    expect(stats1.status).toBe(200);
    expect(stats1.body.data.total).toBe(1);
    expect(stats1.body.data.resolved).toBe(1);
    expect(stats1.body.data.cacheHit).toBe(false);

    const stats2 = await request(app).get('/api/incidents/stats');
    expect(stats2.status).toBe(200);
    expect(stats2.body.data.cacheHit).toBe(true);
  });

  it('filters and paginates incidents', async () => {
    await request(app).post('/api/incidents').send({
      title: 'Auth token latency',
      description: 'JWT signing latency spiked above 800ms.',
      service: 'auth-api',
      severity: 'P2',
    });
    await request(app).post('/api/incidents').send({
      title: 'Webhook delivery delay',
      description: 'Outbound webhooks delayed by 4 minutes.',
      service: 'webhooks',
      severity: 'P3',
    });

    const filtered = await request(app).get('/api/incidents?severity=P2&page=1&limit=10');
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].service).toBe('auth-api');
    expect(filtered.body.pagination.total).toBe(1);
  });

  it('returns 400 for invalid ObjectId and 404 for missing incident', async () => {
    const badId = await request(app).get('/api/incidents/not-an-id');
    expect(badId.status).toBe(400);
    expect(badId.body.error).toBe('VALIDATION_ERROR');

    const missing = await request(app).get('/api/incidents/507f1f77bcf86cd799439011');
    expect(missing.status).toBe(404);
    expect(missing.body.error).toBe('INCIDENT_NOT_FOUND');
  });
});
