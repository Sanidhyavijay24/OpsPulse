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

    // 4. Stats endpoint + TTL cache verification
    const stats1 = await request(app).get('/api/incidents/stats');
    expect(stats1.status).toBe(200);
    expect(stats1.body.data.total).toBe(1);
    expect(stats1.body.data.resolved).toBe(1);
    expect(stats1.body.data.cacheHit).toBe(false);

    const stats2 = await request(app).get('/api/incidents/stats');
    expect(stats2.status).toBe(200);
    expect(stats2.body.data.cacheHit).toBe(true);
  });

  it('deletes incident and invalidates statsCache so next GET returns cacheHit: false', async () => {
    // First create an incident to have something to delete
    const rbRes = await request(app)
      .post('/api/runbooks')
      .send({
        title: 'DB Pool Mitigation',
        service: 'orders-api',
        summary: 'Increase pool size and inspect slow queries.',
        steps: ['Check pg_stat_activity', 'Scale read replica'],
      });
    const runbookId = rbRes.body.data._id;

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
    const incidentId = createRes.body.data._id;

    // Resolve the incident first (so stats show resolved: 1)
    await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .send({ status: 'resolved', note: 'Fixed' });

    // Warm the stats cache: first call populates, second call hits
    const warm1 = await request(app).get('/api/incidents/stats');
    expect(warm1.body.data.cacheHit).toBe(false);
    const warm2 = await request(app).get('/api/incidents/stats');
    expect(warm2.body.data.cacheHit).toBe(true);
    expect(warm2.body.data.resolved).toBe(1);

    // Delete the incident
    const deleteRes = await request(app).delete(`/api/incidents/${incidentId}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.deleted).toBe(true);

    // Verify stats cache was invalidated by the delete
    const statsAfterDelete = await request(app).get('/api/incidents/stats');
    expect(statsAfterDelete.status).toBe(200);
    expect(statsAfterDelete.body.data.cacheHit).toBe(false);
    expect(statsAfterDelete.body.data.resolved).toBe(0);
  });

  it('reopening a resolved incident back to investigating clears resolvedAt to null', async () => {
    // Create an incident and resolve it first
    const rbRes = await request(app)
      .post('/api/runbooks')
      .send({
        title: 'DB Pool Mitigation',
        service: 'orders-api',
        summary: 'Increase pool size and inspect slow queries.',
        steps: ['Check pg_stat_activity', 'Scale read replica'],
      });
    const runbookId = rbRes.body.data._id;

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
    const incidentId = createRes.body.data._id;

    // Resolve the incident
    const resolveRes = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .send({ status: 'resolved', note: 'Index deployed and latency normalized.' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.resolvedAt).toBeTruthy();

    // Verify resolvedAt is set
    expect(resolveRes.body.data.resolvedAt).not.toBeNull();

    // Reopen by transitioning from resolved -> investigating
    const reopenRes = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .send({ status: 'investigating', note: 'Reopened for new investigation' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.status).toBe('investigating');
    expect(reopenRes.body.data.resolvedAt).toBeNull();
  });
});