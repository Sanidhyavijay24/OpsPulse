/**
 * @file cache.service.js
 * @description Lightweight in-memory TTL cache for read-heavy aggregation endpoints
 * @module backend/services
 */

export class TtlCache {
  /**
   * @param {number} defaultTtlMs
   */
  constructor(defaultTtlMs = 15000) {
    this.defaultTtlMs = defaultTtlMs;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  invalidate(key) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }
}
