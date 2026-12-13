/**
 * @file App.jsx
 * @description Main OpsPulse SPA shell with technical-lab layout, live health strip, and triage workspace
 * @module frontend
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api/client.js';
import { StatsBar } from './components/StatsBar.jsx';
import { IncidentDetail } from './components/IncidentDetail.jsx';
import { IncidentFormModal } from './components/IncidentFormModal.jsx';
import { RunbookLibrary } from './components/RunbookLibrary.jsx';

export function App() {
  const [tab, setTab] = useState('incidents');
  const [health, setHealth] = useState(null);
  const [stats, setStats] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({ status: '', severity: '', service: '', q: '', page: 1 });
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [runbooks, setRunbooks] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [healthRes, statsRes, incRes, rbRes] = await Promise.all([
        api.getHealth().catch(() => null),
        api.getStats(),
        api.listIncidents({ ...filters, limit: 10 }),
        api.listRunbooks(),
      ]);
      if (healthRes) setHealth(healthRes);
      setStats(statsRes.data);
      setIncidents(incRes.data);
      setPagination(incRes.pagination);
      setRunbooks(rbRes.data);
    } catch (err) {
      setError(err.message || 'Failed to load data from OpsPulse API');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSelectIncident = async (id) => {
    try {
      const res = await api.getIncident(id);
      setSelectedIncident(res.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateIncident = async (payload) => {
    const res = await api.createIncident(payload);
    await loadDashboard();
    await handleSelectIncident(res.data._id);
    showToast(`Incident "${res.data.title}" opened.`);
  };

  const handleQuickTransition = async (id, nextStatus) => {
    const res = await api.updateIncident(id, { status: nextStatus });
    setSelectedIncident(res.data);
    await loadDashboard();
    showToast(`Transitioned status to ${nextStatus.toUpperCase()}.`);
  };

  const handleAddTimeline = async (id, payload) => {
    const res = await api.addTimeline(id, payload);
    setSelectedIncident(res.data);
    await loadDashboard();
    showToast('Timeline update recorded.');
  };

  const handleDeleteIncident = async (id) => {
    await api.deleteIncident(id);
    if (selectedIncident?._id === id) setSelectedIncident(null);
    await loadDashboard();
    showToast('Incident deleted.');
  };

  const handleCreateRunbook = async (payload) => {
    await api.createRunbook(payload);
    await loadDashboard();
    showToast('Runbook saved.');
  };

  const handleDeleteRunbook = async (id) => {
    await api.deleteRunbook(id);
    await loadDashboard();
    showToast('Runbook deleted.');
  };

  return (
    <>
      <div className="utility-strip">
        <span>OPSPULSE // INCIDENT RESPONSE &amp; RUNBOOK CONSOLE</span>
        <span>
          API: {health?.status === 'ok' ? 'ONLINE' : 'CHECKING'} · DB:{' '}
          {health?.database === 'connected' ? 'MONGODB ATLAS CONNECTED' : 'DISCONNECTED'}
        </span>
      </div>

      <div className="app-shell">
        <header className="topbar">
          <div className="brand-wrap">
            <div className="brand-mark" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 16 16" shapeRendering="crispEdges">
                <rect x="2" y="2" width="12" height="4" fill="#141413" />
                <rect x="3" y="3" width="2" height="2" fill="#c92a2a" />
                <rect x="6" y="3" width="6" height="1" fill="#fbfaf6" />
                <rect x="2" y="7" width="12" height="4" fill="#141413" />
                <rect x="3" y="8" width="2" height="2" fill="#15803d" />
                <rect x="6" y="8" width="6" height="1" fill="#fbfaf6" />
                <rect x="4" y="12" width="8" height="2" fill="#c92a2a" />
                <rect x="2" y="14" width="12" height="1" fill="#141413" />
              </svg>
            </div>
            <div className="brand">
              <div className="brand-kicker">MERN RELIABILITY WORKBENCH · STATE MACHINE + TTL CACHE</div>
              <h1>
                OPSPULSE <span>// LAB</span>
              </h1>
            </div>
          </div>

          <nav className="nav-actions">
            <button
              type="button"
              className={`btn ${tab === 'incidents' ? 'active' : ''}`}
              onClick={() => setTab('incidents')}
            >
              [Incidents]
            </button>
            <button
              type="button"
              className={`btn ${tab === 'runbooks' ? 'active' : ''}`}
              onClick={() => setTab('runbooks')}
            >
              [Runbooks: {runbooks.length}]
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
              + Declare Incident
            </button>
          </nav>
        </header>

        {toast && <div className="toast-banner">✓ {toast}</div>}
        {error && <div className="error-banner">ERROR: {error}</div>}

        <div className="workspace-grid">
          <StatsBar stats={stats} />

          <main style={{ minWidth: 0 }}>
            {tab === 'incidents' ? (
              <section className="section-block" aria-label="Incident Queue and Inspector">
            <div className="section-header">
              <span className="section-title">02 // Active Incident Queue &amp; Inspector</span>
              <span className="section-pill">{pagination.total} MATCHING RECORDS</span>
            </div>

            <div className="section-body">
              <div className="filters-bar">
                <input
                  className="input"
                  placeholder="Filter by title, description, or service..."
                  value={filters.q}
                  onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value, page: 1 }))}
                />
                <select
                  className="select"
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
                >
                  <option value="">All Statuses</option>
                  <option value="investigating">Investigating</option>
                  <option value="identified">Identified</option>
                  <option value="monitoring">Monitoring</option>
                  <option value="resolved">Resolved</option>
                </select>
                <select
                  className="select"
                  value={filters.severity}
                  onChange={(e) => setFilters((f) => ({ ...f, severity: e.target.value, page: 1 }))}
                >
                  <option value="">All Severities</option>
                  <option value="P1">P1</option>
                  <option value="P2">P2</option>
                  <option value="P3">P3</option>
                  <option value="P4">P4</option>
                </select>
              </div>

              <div className="layout-split">
                <div className="panel">
                  {loading && incidents.length === 0 ? (
                    <p className="mono" style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                      Querying MongoDB...
                    </p>
                  ) : incidents.length === 0 ? (
                    <p className="mono" style={{ color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                      No incidents match your current filters.
                    </p>
                  ) : (
                    <div className="incident-list">
                      {incidents.map((inc) => (
                        <div
                          key={inc._id}
                          className={`incident-card ${selectedIncident?._id === inc._id ? 'selected' : ''}`}
                          onClick={() => handleSelectIncident(inc._id)}
                        >
                          <div className="incident-card-top">
                            <h3 className="incident-title">{inc.title}</h3>
                            <span className={`badge sev-${inc.severity}`}>{inc.severity}</span>
                          </div>
                          <div className="incident-meta">
                            <span className={`badge status-${inc.status}`}>{inc.status}</span>
                            <span>SVC: {inc.service}</span>
                            <span>{new Date(inc.createdAt).toLocaleString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pagination-bar">
                    <span>
                      PAGE {pagination.page} / {pagination.totalPages} ({pagination.total} TOTAL)
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={pagination.page <= 1}
                        onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={pagination.page >= pagination.totalPages}
                        onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>

                <IncidentDetail
                  incident={selectedIncident}
                  onAddTimeline={handleAddTimeline}
                  onQuickTransition={handleQuickTransition}
                  onDelete={handleDeleteIncident}
                />
              </div>
            </div>
          </section>
        ) : (
              <RunbookLibrary
                runbooks={runbooks}
                onCreate={handleCreateRunbook}
                onDelete={handleDeleteRunbook}
              />
            )}
          </main>
        </div>

        {showCreateModal && (
          <IncidentFormModal
            runbooks={runbooks}
            onClose={() => setShowCreateModal(false)}
            onSubmit={handleCreateIncident}
          />
        )}
      </div>
    </>
  );
}

export default App;
