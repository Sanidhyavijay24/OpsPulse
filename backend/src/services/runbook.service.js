/**
 * @file runbook.service.js
 * @description Business logic for Runbook CRUD operations
 * @module backend/services
 */

import { Runbook } from '../models/runbook.model.js';
import { AppError } from '../utils/appError.js';

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listRunbooks({ service, q }) {
  const filter = {};
  if (service) filter.service = service.toLowerCase();
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: regex }, { summary: regex }, { service: regex }];
  }

  return Runbook.find(filter).sort({ createdAt: -1 }).lean();
}

export async function createRunbook(payload) {
  const runbook = await Runbook.create(payload);
  return runbook.toObject();
}

export async function updateRunbook(id, updates) {
  const runbook = await Runbook.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  }).lean();

  if (!runbook) {
    throw new AppError(404, 'RUNBOOK_NOT_FOUND', 'Runbook not found');
  }
  return runbook;
}

export async function deleteRunbook(id) {
  const deleted = await Runbook.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'RUNBOOK_NOT_FOUND', 'Runbook not found');
  }
  return { deleted: true, id };
}
