/**
 * @file incident.routes.js
 * @description REST API routes for Incidents, Stats, and Timelines
 * @module backend/routes
 */

import { Router } from 'express';
import { validate } from '../middleware/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addTimelineSchema,
  createIncidentSchema,
  listIncidentsQuerySchema,
  objectIdParamSchema,
  updateIncidentSchema,
} from '../validators/incident.validator.js';
import {
  addTimelineEntry,
  createIncident,
  deleteIncident,
  getIncidentById,
  getIncidentStats,
  listIncidents,
  updateIncident,
} from '../services/incident.service.js';

const router = Router();

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const stats = await getIncidentStats();
    res.json({ data: stats });
  })
);

router.get(
  '/',
  validate({ query: listIncidentsQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listIncidents(req.query);
    res.json({ data: result.items, pagination: result.pagination });
  })
);

router.post(
  '/',
  validate({ body: createIncidentSchema }),
  asyncHandler(async (req, res) => {
    const incident = await createIncident(req.body);
    res.status(201).json({ data: incident });
  })
);

router.get(
  '/:id',
  validate({ params: objectIdParamSchema }),
  asyncHandler(async (req, res) => {
    const incident = await getIncidentById(req.params.id);
    res.json({ data: incident });
  })
);

router.patch(
  '/:id',
  validate({ params: objectIdParamSchema, body: updateIncidentSchema }),
  asyncHandler(async (req, res) => {
    const incident = await updateIncident(req.params.id, req.body);
    res.json({ data: incident });
  })
);

router.post(
  '/:id/timeline',
  validate({ params: objectIdParamSchema, body: addTimelineSchema }),
  asyncHandler(async (req, res) => {
    const incident = await addTimelineEntry(req.params.id, req.body);
    res.status(201).json({ data: incident });
  })
);

router.delete(
  '/:id',
  validate({ params: objectIdParamSchema }),
  asyncHandler(async (req, res) => {
    const result = await deleteIncident(req.params.id);
    res.json({ data: result });
  })
);

export default router;
