/**
 * @file IncidentFormModal.jsx
 * @description Modal form for creating a new incident with optional linked runbook
 * @module frontend/components
 */

import React, { useState } from 'react';

export function IncidentFormModal({ runbooks, onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: '',
    service: '',
    severity: 'P2',
    description: '',
    author: 'on-call-engineer',
    runbookId: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        title: form.title.trim(),
        service: form.service.trim(),
        severity: form.severity,
        description: form.description.trim(),
        author: form.author.trim() || 'on-call-engineer',
        runbookId: form.runbookId || null,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create incident');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="New Incident">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Declare New Incident</h2>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <input
            className="input"
            placeholder="Incident title (e.g., Auth API 502 spike)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
            minLength={3}
            maxLength={140}
          />

          <div className="form-row">
            <input
              className="input"
              placeholder="Affected service (e.g., auth-api)"
              value={form.service}
              onChange={(e) => setForm({ ...form, service: e.target.value })}
              required
              minLength={2}
              maxLength={60}
            />
            <select
              className="select"
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
            >
              <option value="P1">P1 — Critical</option>
              <option value="P2">P2 — High</option>
              <option value="P3">P3 — Medium</option>
              <option value="P4">P4 — Low</option>
            </select>
          </div>

          <div className="form-row">
            <input
              className="input"
              placeholder="Reporter / Author"
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
              minLength={2}
              maxLength={60}
            />
            <select
              className="select"
              value={form.runbookId}
              onChange={(e) => setForm({ ...form, runbookId: e.target.value })}
            >
              <option value="">No linked runbook</option>
              {runbooks.map((rb) => (
                <option key={rb._id} value={rb._id}>
                  {rb.title} ({rb.service})
                </option>
              ))}
            </select>
          </div>

          <textarea
            className="textarea"
            rows={4}
            placeholder="Describe impact, symptoms, and initial observations (min 10 chars)..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
            minLength={10}
            maxLength={2000}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
