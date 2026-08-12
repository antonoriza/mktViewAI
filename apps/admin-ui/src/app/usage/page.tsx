'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from '../../lib/api-client';

export default function UsagePage() {
  const [usageList, setUsageList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUsage();
  }, []);

  async function loadUsage() {
    setLoading(true);
    const res = await fetchApi<any[]>('/admin/usage');
    if (res.success && res.data) {
      setUsageList(res.data);
    }
    setLoading(false);
  }

  const totalApiCalls = usageList.reduce((acc, u) => acc + u.totalApiCalls, 0);
  const totalTokens = usageList.reduce((acc, u) => acc + u.totalTokensUsed, 0);
  const totalEstimatedCost = usageList.reduce((acc, u) => acc + u.estimatedCostUsd, 0);

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Usage & Consumption Analytics</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Monitor API call metrics, token consumption, and runtime costs across all tenants
          </p>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="card stat-card">
          <span className="stat-label">Total API Calls</span>
          <span className="stat-value" style={{ color: 'var(--accent-cyan)' }}>
            {totalApiCalls}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Aggregate request volume</span>
        </div>

        <div className="card stat-card">
          <span className="stat-label">Total LLM Tokens</span>
          <span className="stat-value" style={{ color: 'var(--accent-purple)' }}>
            {totalTokens.toLocaleString()}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Prompt + Completion tokens</span>
        </div>

        <div className="card stat-card">
          <span className="stat-label">Est. Provider Cost</span>
          <span className="stat-value" style={{ color: 'var(--accent-green)' }}>
            ${totalEstimatedCost.toFixed(2)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Based on ~$0.002/1k tokens</span>
        </div>

        <div className="card stat-card">
          <span className="stat-label">Avg. Memory / Process</span>
          <span className="stat-value" style={{ color: 'var(--accent-amber)' }}>
            11.2 MB
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Go process footprint</span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '16px' }}>
          Tenant Usage Breakdown
        </h3>

        {loading ? (
          <div style={{ color: 'var(--text-muted)' }}>Loading usage statistics...</div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Tenant Name</th>
                  <th>LLM Provider / Model</th>
                  <th>Total API Calls</th>
                  <th>Tokens Consumed</th>
                  <th>Uptime (sec)</th>
                  <th>Est. Cost ($)</th>
                </tr>
              </thead>
              <tbody>
                {usageList.map((u) => (
                  <tr key={u.tenantId}>
                    <td style={{ fontWeight: 600 }}>{u.tenantName}</td>
                    <td>
                      <span style={{ color: 'var(--accent-cyan)' }}>{u.llmProvider.toUpperCase()}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.llmModel}</div>
                    </td>
                    <td>{u.totalApiCalls}</td>
                    <td style={{ fontWeight: 600 }}>{u.totalTokensUsed.toLocaleString()}</td>
                    <td>{u.totalUptimeSeconds}s</td>
                    <td style={{ color: 'var(--accent-green)', fontWeight: 600 }}>
                      ${u.estimatedCostUsd.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
