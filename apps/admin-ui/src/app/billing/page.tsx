'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from '../../lib/api-client';

export default function BillingPage() {
  const [usageList, setUsageList] = useState<any[]>([]);

  useEffect(() => {
    loadUsage();
  }, []);

  async function loadUsage() {
    const res = await fetchApi<any[]>('/admin/usage');
    if (res.success && res.data) {
      setUsageList(res.data);
    }
  }

  const totalEstTokens = usageList.reduce((acc, u) => acc + u.totalTokensUsed, 0);
  const totalEstCost = usageList.reduce((acc, u) => acc + u.estimatedCostUsd, 0);
  const projectedRevenue = usageList.length * 29.0; // $29/mo tier assumption

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Billing & Revenue Estimator</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Monitor tenant consumption costs vs estimated subscription revenue (Stripe readiness)
          </p>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="card stat-card">
          <span className="stat-label">Active Subscriptions</span>
          <span className="stat-value" style={{ color: 'var(--accent-purple)' }}>
            {usageList.length}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>MVP Tenant accounts</span>
        </div>

        <div className="card stat-card">
          <span className="stat-label">Projected Monthly Revenue</span>
          <span className="stat-value" style={{ color: 'var(--accent-green)' }}>
            ${projectedRevenue.toFixed(2)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>@ $29.00/mo flat rate</span>
        </div>

        <div className="card stat-card">
          <span className="stat-label">Total LLM API Cost</span>
          <span className="stat-value" style={{ color: 'var(--accent-red)' }}>
            ${totalEstCost.toFixed(2)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{totalEstTokens.toLocaleString()} tokens</span>
        </div>

        <div className="card stat-card">
          <span className="stat-label">Estimated Gross Margin</span>
          <span className="stat-value" style={{ color: 'var(--accent-cyan)' }}>
            {projectedRevenue > 0
              ? `${Math.round(((projectedRevenue - totalEstCost) / projectedRevenue) * 100)}%`
              : '100%'}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>High-margin SaaS model</span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '12px' }}>
          💳 Tenant Billing Overview
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
          Notice: Payment gateway integration (Stripe / Paddle) is omitted in MVP to keep the platform lean. Metering logs are recorded in SQLite to support automated invoicing when auth & billing are enabled.
        </p>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Tenant Name</th>
                <th>Plan Tier</th>
                <th>Monthly Rate</th>
                <th>Token Usage</th>
                <th>Est. API Expense</th>
                <th>Net Margin</th>
              </tr>
            </thead>
            <tbody>
              {usageList.map((u) => {
                const sub = 29.0;
                const margin = sub - u.estimatedCostUsd;
                return (
                  <tr key={u.tenantId}>
                    <td style={{ fontWeight: 600 }}>{u.tenantName}</td>
                    <td>Pro Agent Plan</td>
                    <td>$29.00 / mo</td>
                    <td>{u.totalTokensUsed.toLocaleString()}</td>
                    <td style={{ color: 'var(--accent-red)' }}>${u.estimatedCostUsd.toFixed(2)}</td>
                    <td style={{ color: 'var(--accent-green)', fontWeight: 600 }}>
                      ${margin.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
