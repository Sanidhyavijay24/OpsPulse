/**
 * @file incident.validator.js
 * @description Strict Zod schemas for Incident endpoints
 * @module backend/validators
 */

import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/incident.model.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const objectIdParamSchema = z
  .object({
    id: z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId'),
  })
  .strict();

export const listIncidentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(INCIDENT_STATUSES).optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    service: z.string().trim().min(1).max(60).optional(),
    q: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const createIncidentSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().min(10).max(2000),
    service: z.string().trim().min(2).max(60),
    severity: z.enum(INCIDENT_SEVERITIES),
    author: z.string().trim().min(2).max(60).optional(),
    runbookId: z.string().regex(objectIdRegex, 'Invalid runbookId').nullable().optional(),
  })
  .strict();

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    service: z.string().trim().min(2).max(60).optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    runbookId: z.string().regex(objectIdRegex, 'Invalid runbookId').nullable().optional(),
    author: z.string().trim().min(2).max(60).optional(),
    note: z.string().trim().min(2).max(1000).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addTimelineSchema = z
  .object({
    message: z.string().trim().min(2).max(1000),
    author: z.string().trim().min(2).max(60).default('on-call-engineer'),
    status: z.enum(INCIDENT_STATUSES).optional(),
  })
  .strict();
