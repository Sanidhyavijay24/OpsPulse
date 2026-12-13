/**
 * @file IncidentDetail.jsx
 * @description Incident receipt & inspector with interactive 4-step state machine, runbook, and timeline
 * @module frontend/components
 */

import React, { useState } from 'react';

const STEPS = [
  { key: 'investigating', num: '01', label: 'Investigating' },
  { key: 'identified', num: '02', label: 'Identified' },
  { key: 'monitoring', num: '03', label: 'Monitoring' },
  { key: 'resolved', num: '04', label: 'Resolved' },
];

const VALID_NEXT_STATUSES = {
  investigating: new Set(['investigating', 'identified', 'monitoring', 'resolved']),
  identified: new Set(['identified', 'investigating', 'monitoring', 'resolved']),
  monitoring: new Set(['monitoring', 'investigating', 'resolved']),
  resolved: new Set(['resolved', 'investigating']),
};

export function IncidentDetail({ incident, onAddTimeline, onQuickTransition, onDelete }) {
  const [message, setMessage] = useState('');
  const [author, setAuthor] = useState('on-call-engineer');
  const [nextStatus, setNextStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!incident) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: '42px 20px' }}>
        <div className="mono" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
          *** NO INCIDENT SELECTED ***
        </div>
        <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem', marginTop: 8 }}>
          Select an incident from the queue to inspect its state machine, linked runbook, and timeline.
        </p>
      </div>
    );
  }

  const allowedSet = VALID_NEXT_STATUSES[incident.status] || new Set([incident.status]);

  const handleStepClick = async (targetStatus) => {
    if (targetStatus === incident.status || !allowedSet.has(targetStatus)) return;
    setError('');
    setSaving(true);
    try {
      await onQuickTransition(incident._id, targetStatus);
    } catch (err) {
      setError(err.message || 'Status transition failed');
    } finally {
      setSaving(false);
    }
  };

  const handleTimelineSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onAddTimeline(incident._id, {
        message: message.trim(),
        author: author.trim() || 'on-call-engineer',
        ...(nextStatus && nextStatus !== incident.status ? { status: nextStatus } : {}),
      });
      setMessage('');
      setNextStatus('');
    } catch (err) {
      setError(err.message || 'Failed to post update');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <span className="mono" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
          *** INCIDENT RECEIPT ***
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className={`badge sev-${incident.severity}`}>{incident.severity}</span>
          <span className={`badge status-${incident.status}`}>{incident.status}</span>
          <button type="button" className="btn btn-danger" onClick={() => onDelete(incident._id)}>
            Delete
          </button>
        </div>
      </div>

      <hr className="receipt-divider" />

      <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
        SERVICE: <strong>{incident.service}</strong> · OPENED: {new Date(incident.createdAt).toLocaleString()}
      </div>
      <h2 style={{ margin: '4px 0 8px', fontSize: '1.15rem' }}>{incident.title}</h2>
      <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem', margin: 0 }}>{incident.description}</p>

      <div className="stepper-grid" aria-label="Incident State Machine">
        {STEPS.map((step) => {
          const isCurrent = incident.status === step.key;
          const isAllowed = allowedSet.has(step.key);
          return (
            <button
              key={step.key}
              type="button"
              disabled={!isAllowed || saving}
              onClick={() => handleStepClick(step.key)}
              className={`step-box ${isCurrent ? 'current' : ''} ${!isAllowed ? 'disabled' : ''}`}
              title={
                isCurrent
                  ? 'Current state'
                  : isAllowed
                    ? `Transition to ${step.label}`
                    : `Cannot jump directly from ${incident.status} to ${step.label}`
              }
            >
              <div style={{ fontWeight: 700 }}>{step.num}. {step.label}</div>
            </button>
          );
        })}
      </div>

      {incident.runbookId && (
        <div className="runbook-box">
          <div className="mono" style={{ fontWeight: 700, fontSize: '0.78rem', textTransform: 'uppercase' }}>
            LINKED RUNBOOK // {incident.runbookId.title}
          </div>
          <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)', marginTop: 3 }}>
            {incident.runbookId.summary}
          </div>
          <ol>
            {incident.runbookId.steps?.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      <div className="mono" style={{ fontSize: '0.76rem', fontWeight: 700, marginTop: 14 }}>
        TIMELINE LOG ({incident.timeline?.length || 0})
      </div>
      <div className="timeline-list">
        {[...(incident.timeline || [])].reverse().map((entry) => (
          <div key={entry._id} className="timeline-item">
            <div className="timeline-item-header">
              <span>
                <strong>{entry.author}</strong> · [{entry.statusSnapshot}]
              </span>
              <span>{new Date(entry.createdAt).toLocaleString()}</span>
            </div>
            <div style={{ fontSize: '0.86rem' }}>{entry.message}</div>
          </div>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}

      <form className="form-grid" onSubmit={handleTimelineSubmit}>
        <div className="form-row">
          <input
            className="input"
            placeholder="Your name"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            minLength={2}
            maxLength={60}
          />
          <select
            className="select"
            value={nextStatus || incident.status}
            onChange={(e) => setNextStatus(e.target.value)}
          >
            {[...allowedSet].map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </select>
        </div>
        <textarea
          className="textarea"
          rows={2}
          placeholder="Append investigation note or mitigation update..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          minLength={2}
          maxLength={1000}
        />
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Posting...' : 'Post Timeline Update'}
        </button>
      </form>
    </div>
  );
}
