/**
 * @file RunbookLibrary.jsx
 * @description 03 // RUNBOOK LIBRARY section for viewing, creating, and deleting runbooks
 * @module frontend/components
 */

import React, { useState } from 'react';

export function RunbookLibrary({ runbooks, onCreate, onDelete }) {
  const [form, setForm] = useState({
    title: '',
    service: '',
    summary: '',
    stepsText: '',
    tagsText: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const steps = form.stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const tags = form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await onCreate({
        title: form.title.trim(),
        service: form.service.trim(),
        summary: form.summary.trim(),
        steps,
        tags,
      });

      setForm({ title: '', service: '', summary: '', stepsText: '', tagsText: '' });
    } catch (err) {
      setError(err.message || 'Failed to create runbook');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="section-block" aria-label="Runbook Library">
      <div className="section-header">
        <span className="section-title">03 // Runbook Library</span>
        <span className="section-pill">{runbooks.length} PLAYBOOKS</span>
      </div>

      <div className="section-body">
        <div className="layout-split">
          <div className="panel">
            {runbooks.length === 0 ? (
              <p className="mono" style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                No runbooks yet. Create one on the right to link to incidents.
              </p>
            ) : (
              <div className="incident-list">
                {runbooks.map((rb) => (
                  <div key={rb._id} className="incident-card" style={{ cursor: 'default' }}>
                    <div className="incident-card-top">
                      <h3 className="incident-title">{rb.title}</h3>
                      <button type="button" className="btn btn-danger" onClick={() => onDelete(rb._id)}>
                        Delete
                      </button>
                    </div>
                    <div className="incident-meta" style={{ marginBottom: 6 }}>
                      <span className="badge">{rb.service}</span>
                      {rb.tags?.map((t) => (
                        <span key={t} className="badge" style={{ background: 'var(--surface-muted)' }}>
                          #{t}
                        </span>
                      ))}
                    </div>
                    <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', margin: '6px 0 8px' }}>
                      {rb.summary}
                    </p>
                    <ol style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem' }}>
                      {rb.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <div className="mono" style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 12 }}>
              *** CREATE NEW RUNBOOK ***
            </div>
            {error && <div className="error-banner">{error}</div>}
            <form className="form-grid" onSubmit={handleSubmit}>
              <input
                className="input"
                placeholder="Runbook title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                minLength={3}
              />
              <input
                className="input"
                placeholder="Service (e.g., auth-api)"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                required
                minLength={2}
              />
              <input
                className="input"
                placeholder="Short summary"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                required
                minLength={5}
              />
              <textarea
                className="textarea"
                rows={5}
                placeholder="Remediation steps (one step per line)"
                value={form.stepsText}
                onChange={(e) => setForm({ ...form, stepsText: e.target.value })}
                required
              />
              <input
                className="input"
                placeholder="Tags (comma-separated, e.g., redis, database)"
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
              />
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Runbook'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
