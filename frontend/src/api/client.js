/**
 * @file client.js
 * @description Fetch API client for OpsPulse backend with structured error handling
 * @module frontend/api
 */

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.code = payload.error || 'REQUEST_FAILED';
    err.details = payload.details;
    err.status = response.status;
    throw err;
  }

  return payload;
}

export const api = {
  getHealth: () => request('/health'),
  getStats: () => request('/incidents/stats'),
  listIncidents: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const query = qs.toString();
    return request(`/incidents${query ? `?${query}` : ''}`);
  },
  getIncident: (id) => request(`/incidents/${id}`),
  createIncident: (body) => request('/incidents', { method: 'POST', body: JSON.stringify(body) }),
  updateIncident: (id, body) => request(`/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  addTimeline: (id, body) =>
    request(`/incidents/${id}/timeline`, { method: 'POST', body: JSON.stringify(body) }),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),
  listRunbooks: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const query = qs.toString();
    return request(`/runbooks${query ? `?${query}` : ''}`);
  },
  createRunbook: (body) => request('/runbooks', { method: 'POST', body: JSON.stringify(body) }),
  deleteRunbook: (id) => request(`/runbooks/${id}`, { method: 'DELETE' }),
};
