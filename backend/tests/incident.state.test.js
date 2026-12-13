/**
 * @file incident.state.test.js
 * @description Unit tests for Incident state machine transitions and TtlCache
 * @module backend/tests
 */

import { describe, expect, it } from 'vitest';
import { assertValidStatusTransition } from '../src/services/incident.service.js';
import { TtlCache } from '../src/services/cache.service.js';
import { AppError } from '../src/utils/appError.js';

describe('Incident Status State Machine', () => {
  it('allows valid forward and rollback transitions', () => {
    expect(() => assertValidStatusTransition('investigating', 'identified')).not.toThrow();
    expect(() => assertValidStatusTransition('identified', 'monitoring')).not.toThrow();
    expect(() => assertValidStatusTransition('monitoring', 'resolved')).not.toThrow();
    expect(() => assertValidStatusTransition('resolved', 'investigating')).not.toThrow();
  });

  it('rejects invalid transitions from resolved directly to monitoring or identified', () => {
    expect(() => assertValidStatusTransition('resolved', 'monitoring')).toThrow(AppError);
    expect(() => assertValidStatusTransition('resolved', 'identified')).toThrow(AppError);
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
});
