/**
 * @file incident.model.js
 * @description Mongoose schema, timeline subdocuments, and compound indexes for Incidents
 * @module backend/models
 */

import mongoose from 'mongoose';

export const INCIDENT_SEVERITIES = ['P1', 'P2', 'P3', 'P4'];
export const INCIDENT_STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'];

const timelineEntrySchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 1000,
    },
    author: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
      default: 'on-call-engineer',
    },
    statusSnapshot: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    service: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 60,
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      required: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'investigating',
      required: true,
    },
    runbookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Runbook',
      default: null,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Compound indexes for filtered & sorted queries without collection scans
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1, createdAt: -1 });
incidentSchema.index({ createdAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
