/**
 * @file logger.js
 * @description Structured JSON logger with sensitive field redaction
 * @module backend/utils
 */

const REDACTED_KEYS = new Set(['password', 'token', 'secret', 'authorization', 'mongodbUri', 'apiKey']);

function sanitizeMeta(meta) {
  if (!meta || typeof meta !== 'object') return meta;
  const clean = {};
  for (const [key, value] of Object.entries(meta)) {
    clean[key] = REDACTED_KEYS.has(key) ? '[REDACTED]' : value;
  }
  return clean;
}

function log(level, message, meta = undefined) {
  if (process.env.NODE_ENV === 'test' && level === 'info') return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const output = JSON.stringify(entry);
  if (level === 'error') {
    console.error(output);
  } else {
    console.log(output);
  }
}

export const logger = {
  info: (msg, meta) => log('info', msg, meta),
  warn: (msg, meta) => log('warn', msg, meta),
  error: (msg, meta) => log('error', msg, meta),
};
