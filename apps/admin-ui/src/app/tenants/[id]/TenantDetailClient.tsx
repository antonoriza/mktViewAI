'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from '../../../lib/api-client';

export function TenantDetailClient({ id }: { id: string }) {
  const [tenant, setTenant] = useState<any | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTenant();
  }, [id]);

  async function loadTenant() {
    setLoading(true);
    const [tRes, lRes] = await Promise.all([
      fetchApi<any>(`/tenants/${id}`),
      fetchApi<string[]>(`/tenants/${id}/logs?lines=50`),
    ]);

    if (tRes.success && tRes.data) setTenant(tRes.data);
    if (lRes.success && lRes.data) setLogs(lRes.data);
    setLoading(false);
  }

  async function handleAction(action: 'start' | 'stop' | 'restart') {
    await fetchApi(`/tenants/${id}/${action}`, { method: 'POST' });
    loadTenant();
  }

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Tenant Detail</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            ID: <code style={{ color: 'var(--accent-cyan)' }}>{id}</code>
          </p>
        </div>

        <a href="/tenants" className="btn btn-secondary">
          ← Back to Tenants List
        </a>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-muted)' }}>Loading tenant detail...</div>
      ) : tenant ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>{tenant.name}</h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Slug: {tenant.slug} • Created: {new Date(tenant.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button className="btn btn-secondary" onClick={() => handleAction('restart')}>
                  🔄 Restart
                </button>
                {tenant.status === 'active' ? (
                  <button className="btn btn-danger" onClick={() => handleAction('stop')}>
                    ⏹️ Stop
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={() => handleAction('start')}>
                    ▶️ Start
                  </button>
                )}
              </div>
            </div>

            <div className="grid-4">
              <div className="stat-card">
                <span className="stat-label">LLM Provider</span>
                <span className="stat-value" style={{ fontSize: '1.2rem', color: 'var(--accent-cyan)' }}>
                  {tenant.llmProvider.toUpperCase()}
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{tenant.llmModel}</span>
              </div>

              <div className="stat-card">
                <span className="stat-label">Process PID</span>
                <span className="stat-value" style={{ fontSize: '1.2rem' }}>
                  {tenant.process?.pid || 'None'}
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Status: {tenant.status}</span>
              </div>

              <div className="stat-card">
                <span className="stat-label">RAM Usage</span>
                <span className="stat-value" style={{ fontSize: '1.2rem', color: 'var(--accent-green)' }}>
                  {tenant.process?.memoryMb || 10} MB
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Limit: {tenant.maxMemoryMb} MB</span>
              </div>

              <div className="stat-card">
                <span className="stat-label">Uptime</span>
                <span className="stat-value" style={{ fontSize: '1.2rem' }}>
                  {tenant.process?.uptimeSeconds || 0}s
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Restarts: {tenant.process?.restartCount || 0}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '12px' }}>Recent Agent Logs</h4>
            <div className="log-terminal" style={{ background: '#050811', padding: '16px', borderRadius: '8px', fontFamily: 'monospace', fontSize: '0.85rem', color: '#A7F3D0', height: '300px', overflowY: 'auto' }}>
              {logs.length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>No logs captured yet.</div>
              ) : (
                logs.map((line, idx) => <div key={idx}>{line}</div>)
              )}
            </div>
          </div>
        </div>
      ) : (
        <div>Tenant not found.</div>
      )}
    </div>
  );
}
