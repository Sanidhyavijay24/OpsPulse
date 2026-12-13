/**
 * @file runbook.validator.js
 * @description Strict Zod schemas for Runbook endpoints
 * @module backend/validators
 */

import { z } from 'zod';

export const listRunbooksQuerySchema = z
  .object({
    service: z.string().trim().min(1).max(60).optional(),
    q: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const createRunbookSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    service: z.string().trim().min(2).max(60),
    summary: z.string().trim().min(5).max(500),
    steps: z.array(z.string().trim().min(2).max(500)).min(1).max(30),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
  })
  .strict();

export const updateRunbookSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    service: z.string().trim().min(2).max(60).optional(),
    summary: z.string().trim().min(5).max(500).optional(),
    steps: z.array(z.string().trim().min(2).max(500)).min(1).max(30).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
