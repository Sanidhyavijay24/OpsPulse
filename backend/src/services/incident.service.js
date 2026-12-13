/**
 * @file incident.service.js
 * @description Business logic, state-machine validation, and cached stats for Incidents
 * @module backend/services
 */

import { Incident } from '../models/incident.model.js';
import { Runbook } from '../models/runbook.model.js';
import { AppError } from '../utils/appError.js';
import { env } from '../config/env.js';
import { TtlCache } from './cache.service.js';

const STATS_CACHE_KEY = 'incident:stats';
export const statsCache = new TtlCache(env.statsCacheTtlMs);

/**
 * Valid status transition graph.
 * Resolved incidents can only be reopened back to `investigating`.
 */
export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  investigating: new Set(['investigating', 'identified', 'monitoring', 'resolved']),
  identified: new Set(['identified', 'investigating', 'monitoring', 'resolved']),
  monitoring: new Set(['monitoring', 'investigating', 'resolved']),
  resolved: new Set(['resolved', 'investigating']),
});

export function assertValidStatusTransition(currentStatus, nextStatus) {
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus];
  if (!allowed || !allowed.has(nextStatus)) {
    throw new AppError(
      400,
      'INVALID_STATUS_TRANSITION',
      `Cannot transition incident from '${currentStatus}' to '${nextStatus}'`,
      { currentStatus, nextStatus, allowed: allowed ? [...allowed] : [] }
    );
  }
}

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function ensureRunbookExists(runbookId) {
  if (!runbookId) return;
  const exists = await Runbook.exists({ _id: runbookId });
  if (!exists) {
    throw new AppError(404, 'RUNBOOK_NOT_FOUND', 'Referenced runbook does not exist');
  }
}

export async function listIncidents({ page, limit, status, severity, service, q }) {
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service.toLowerCase();
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { service: regex }];
  }

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getIncidentById(id) {
  const incident = await Incident.findById(id).populate('runbookId', 'title service summary steps tags').lean();
  if (!incident) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found');
  }
  return incident;
}

export async function createIncident({ title, description, service, severity, author = 'on-call-engineer', runbookId = null }) {
  await ensureRunbookExists(runbookId);

  const incident = await Incident.create({
    title,
    description,
    service,
    severity,
    status: 'investigating',
    runbookId,
    timeline: [
      {
        message: `Incident opened with severity ${severity} for service ${service.toLowerCase()}.`,
        author,
        statusSnapshot: 'investigating',
      },
    ],
  });

  statsCache.invalidate(STATS_CACHE_KEY);
  return incident.toObject();
}

export async function updateIncident(id, updates) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found');
  }

  if (updates.runbookId !== undefined) {
    await ensureRunbookExists(updates.runbookId);
    incident.runbookId = updates.runbookId;
  }

  const previousStatus = incident.status;
  if (updates.status && updates.status !== previousStatus) {
    assertValidStatusTransition(previousStatus, updates.status);
    incident.status = updates.status;
    incident.resolvedAt = updates.status === 'resolved' ? new Date() : null;

    incident.timeline.push({
      message: updates.note || `Status changed from ${previousStatus} to ${updates.status}.`,
      author: updates.author || 'on-call-engineer',
      statusSnapshot: updates.status,
    });
  }

  if (updates.title !== undefined) incident.title = updates.title;
  if (updates.description !== undefined) incident.description = updates.description;
  if (updates.service !== undefined) incident.service = updates.service;
  if (updates.severity !== undefined) incident.severity = updates.severity;

  await incident.save();
  statsCache.invalidate(STATS_CACHE_KEY);

  return getIncidentById(incident._id);
}

export async function addTimelineEntry(id, { message, author, status }) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found');
  }

  const nextStatus = status || incident.status;
  if (status && status !== incident.status) {
    assertValidStatusTransition(incident.status, status);
    incident.status = status;
    incident.resolvedAt = status === 'resolved' ? new Date() : null;
  }

  incident.timeline.push({
    message,
    author,
    statusSnapshot: nextStatus,
  });

  await incident.save();
  statsCache.invalidate(STATS_CACHE_KEY);

  return getIncidentById(incident._id);
}

export async function deleteIncident(id) {
  const deleted = await Incident.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found');
  }
  statsCache.invalidate(STATS_CACHE_KEY);
  return { deleted: true, id };
}

export async function getIncidentStats({ bypassCache = false } = {}) {
  if (!bypassCache) {
    const cached = statsCache.get(STATS_CACHE_KEY);
    if (cached) {
      return { ...cached, cacheHit: true };
    }
  }

  const [summary] = await Incident.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
        mttr: [
          { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
          {
            $project: {
              resolutionMinutes: {
                $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 60000],
              },
            },
          },
          { $group: { _id: null, avgMinutes: { $avg: '$resolutionMinutes' }, resolvedCount: { $sum: 1 } } },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  const statusCounts = { investigating: 0, identified: 0, monitoring: 0, resolved: 0 };
  for (const row of summary.byStatus) {
    statusCounts[row._id] = row.count;
  }

  const severityCounts = { P1: 0, P2: 0, P3: 0, P4: 0 };
  for (const row of summary.bySeverity) {
    severityCounts[row._id] = row.count;
  }

  const totalCount = summary.total[0]?.count || 0;
  const openCount = totalCount - statusCounts.resolved;
  const avgMttrMinutes = summary.mttr[0]?.avgMinutes
    ? Number(summary.mttr[0].avgMinutes.toFixed(1))
    : 0;

  const result = {
    total: totalCount,
    open: openCount,
    resolved: statusCounts.resolved,
    avgMttrMinutes,
    byStatus: statusCounts,
    bySeverity: severityCounts,
    generatedAt: new Date().toISOString(),
  };

  if (!bypassCache) {
    statsCache.set(STATS_CACHE_KEY, result);
  }

  return { ...result, cacheHit: false };
}
