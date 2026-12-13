/**
 * @file incident.state.test.js
 * @description Unit tests for Incident state machine transitions and TtlCache
 * @module backend/tests
 */

import { describe, expect, it } from 'vitest';
import { assertValidStatusTransition } from '../src/services/incident.service.js';
import { TtlCache } from '../src/services/cache.service.js';
import { AppError } from '../src/utils/appError.js';
import { createIncidentSchema } from '../src/validators/incident.validator.js';

describe('Incident Status State Machine', () => {
  it('allows valid forward and rollback transitions', () => {
    expect(() => assertValidStatusTransition('investigating', 'identified')).not.toThrow();
    expect(() => assertValidStatusTransition('investigating', 'monitoring')).not.toThrow();
    expect(() => assertValidStatusTransition('investigating', 'resolved')).not.toThrow();
    expect(() => assertValidStatusTransition('identified', 'monitoring')).not.toThrow();
    expect(() => assertValidStatusTransition('identified', 'resolved')).not.toThrow();
    expect(() => assertValidStatusTransition('monitoring', 'resolved')).not.toThrow();
    expect(() => assertValidStatusTransition('monitoring', 'investigating')).not.toThrow();
    expect(() => assertValidStatusTransition('resolved', 'investigating')).not.toThrow();
  });

  it('rejects invalid transitions from resolved directly to monitoring or identified', () => {
    expect(() => assertValidStatusTransition('resolved', 'monitoring')).toThrow(AppError);
    expect(() => assertValidStatusTransition('resolved', 'identified')).toThrow(AppError);
    expect(() => assertValidStatusTransition('resolved', 'resolved')).not.toThrow();
  });

  it('rejects non-existent current status', () => {
    expect(() => assertValidStatusTransition('bogus', 'resolved')).toThrow(AppError);
  });
});

describe('TtlCache', () => {
  it('stores, retrieves, expires, and invalidates entries', async () => {
    const cache = new TtlCache(50);
    cache.set('stats', { open: 3 });
    expect(cache.get('stats')).toEqual({ open: 3 });

    cache.invalidate('stats');
    expect(cache.get('stats')).toBeNull();

    cache.set('short', { ok: true }, 20);
    await new Promise((r) => setTimeout(r, 35));
    expect(cache.get('short')).toBeNull();
  });

  it('clear() removes all entries', async () => {
    const cache = new TtlCache(1000);
    cache.set('a', { x: 1 });
    cache.set('b', { y: 2 });
    expect(cache.get('a')).toEqual({ x: 1 });
    expect(cache.get('b')).toEqual({ y: 2 });

    cache.clear();
    expect(cache.get('a')).toBeNull();
    expect(cache.get('b')).toBeNull();
  });
});

describe('createIncidentSchema boundary cases', () => {
  const validPayload = {
    title: 'Order API 504s',
    description: 'Elevated 504 timeouts on POST /orders endpoint.',
    service: 'orders-api',
    severity: 'P1',
  };

  it('accepts a valid payload', () => {
    const result = createIncidentSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
  });

  it('rejects a title that is too short (min 3)', () => {
    const result = createIncidentSchema.safeParse({ ...validPayload, title: 'ab' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('title');
    }
  });

  it('rejects an invalid severity', () => {
    const result = createIncidentSchema.safeParse({ ...validPayload, severity: 'URGENT' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('severity');
    }
  });

  it('rejects unknown extra keys because the schema is .strict()', () => {
    const result = createIncidentSchema.safeParse({ ...validPayload, unexpectedField: 'hack' });
    expect(result.success).toBe(false);
    if (!result.success) {
      // Zod .strict() rejects unknown keys with code 'unrecognized_keys'
      expect(result.error.issues[0].code).toBe('unrecognized_keys');
    }
  });
});
