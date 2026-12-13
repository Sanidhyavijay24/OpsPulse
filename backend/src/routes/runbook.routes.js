/**
 * @file runbook.routes.js
 * @description REST API routes for Remediation Runbooks
 * @module backend/routes
 */

import { Router } from 'express';
import { validate } from '../middleware/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { objectIdParamSchema } from '../validators/incident.validator.js';
import {
  createRunbookSchema,
  listRunbooksQuerySchema,
  updateRunbookSchema,
} from '../validators/runbook.validator.js';
import {
  createRunbook,
  deleteRunbook,
  listRunbooks,
  updateRunbook,
} from '../services/runbook.service.js';

const router = Router();

router.get(
  '/',
  validate({ query: listRunbooksQuerySchema }),
  asyncHandler(async (req, res) => {
    const runbooks = await listRunbooks(req.query);
    res.json({ data: runbooks });
  })
);

router.post(
  '/',
  validate({ body: createRunbookSchema }),
  asyncHandler(async (req, res) => {
    const runbook = await createRunbook(req.body);
    res.status(201).json({ data: runbook });
  })
);

router.patch(
  '/:id',
  validate({ params: objectIdParamSchema, body: updateRunbookSchema }),
  asyncHandler(async (req, res) => {
    const runbook = await updateRunbook(req.params.id, req.body);
    res.json({ data: runbook });
  })
);

router.delete(
  '/:id',
  validate({ params: objectIdParamSchema }),
  asyncHandler(async (req, res) => {
    const result = await deleteRunbook(req.params.id);
    res.json({ data: result });
  })
);

export default router;
