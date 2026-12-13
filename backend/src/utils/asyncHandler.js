/**
 * @file asyncHandler.js
 * @description Wraps async Express route handlers to forward errors to global error middleware
 * @module backend/utils
 */

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
