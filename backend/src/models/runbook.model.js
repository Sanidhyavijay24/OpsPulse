/**
 * @file runbook.model.js
 * @description Mongoose schema and indexes for remediation Runbooks
 * @module backend/models
 */

import mongoose from 'mongoose';

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    service: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 60,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 500,
    },
    steps: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 30,
        message: 'Runbook must contain between 1 and 30 steps',
      },
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 10,
        message: 'Runbook can have at most 10 tags',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

runbookSchema.index({ service: 1, createdAt: -1 });

export const Runbook = mongoose.model('Runbook', runbookSchema);
