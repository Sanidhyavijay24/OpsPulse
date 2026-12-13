/**
 * @file StatsBar.jsx
 * @description 01 // RELIABILITY TELEMETRY vertical rail with KPIs and P1-P4 progress bars
 * @module frontend/components
 */

import React from 'react';

export function StatsBar({ stats }) {
  if (!stats) return null;

  const total = Math.max(stats.total || 0, 1);
  const sev = stats.bySeverity || { P1: 0, P2: 0, P3: 0, P4: 0 };

  const severities = [
    { key: 'P1', count: sev.P1, color: 'var(--red)' },
    { key: 'P2', count: sev.P2, color: 'var(--p2-bar)' },
    { key: 'P3', count: sev.P3, color: 'var(--p3)' },
    { key: 'P4', count: sev.P4, color: 'var(--p4)' },
  ];

  return (
    <aside className="section-block telemetry-rail" aria-label="Reliability Telemetry">
      <div className="section-header">
        <span className="section-title">01 // Telemetry</span>
        <span className={`section-pill ${stats.cacheHit ? 'ok' : ''}`}>
          {stats.cacheHit ? 'TTL HIT' : 'LIVE'}
        </span>
      </div>

      <div className="section-body">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Open Incidents</div>
            <div className="stat-value" style={{ color: stats.open > 0 ? 'var(--red)' : 'var(--ink)' }}>
              {stats.open}
            </div>
            <div className="stat-sub">of {stats.total} total tracked</div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Critical (P1)</div>
            <div className="stat-value" style={{ color: sev.P1 > 0 ? 'var(--red)' : 'var(--ink)' }}>
              {sev.P1}
            </div>
            <div className="stat-sub">High (P2): {sev.P2}</div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Resolved</div>
            <div className="stat-value" style={{ color: 'var(--green)' }}>
              {stats.resolved}
            </div>
            <div className="stat-sub">Monitoring: {stats.byStatus?.monitoring ?? 0}</div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Avg MTTR</div>
            <div className="stat-value">{stats.avgMttrMinutes}m</div>
            <div className="stat-sub">Mean Time To Resolution</div>
          </div>
        </div>

        <div className="sev-rows" aria-label="Severity Breakdown">
          <div className="stat-label" style={{ marginBottom: 2 }}>
            Severity Breakdown
          </div>
          {severities.map((item) => (
            <div key={item.key} className="sev-row">
              <span style={{ color: item.color }}>{item.key}</span>
              <div className="sev-track">
                <div
                  className="sev-fill"
                  style={{
                    width: `${(item.count / total) * 100}%`,
                    background: item.color,
                  }}
                />
              </div>
              <span style={{ textAlign: 'right' }}>{item.count}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
