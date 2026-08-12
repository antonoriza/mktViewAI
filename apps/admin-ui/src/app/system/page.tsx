'use client';

import { useEffect, useState } from 'react';
import type { SystemHealth } from '@mktviewai/shared';
import { fetchApi } from '../../lib/api-client';

export default function SystemPage() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSystem();
  }, []);

  async function loadSystem() {
    setLoading(true);
    const [hRes, sRes] = await Promise.all([
      fetchApi<SystemHealth>('/admin/system'),
      fetchApi<any[]>('/admin/snapshots'),
    ]);

    if (hRes.success && hRes.data) setHealth(hRes.data);
    if (sRes.success && sRes.data) setSnapshots(sRes.data);
    setLoading(false);
  }

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>VPS Infrastructure Health</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            CPU, Memory, Disk, and Process Supervisor status
          </p>
        </div>

        <button className="btn btn-secondary" onClick={loadSystem}>
          🔄 Refresh Hardware Stats
        </button>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-muted)' }}>Loading system diagnostics...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="grid-4">
            <div className="card stat-card">
              <span className="stat-label">Host CPU Utilization</span>
              <span className="stat-value" style={{ color: 'var(--accent-cyan)' }}>
                {health?.cpuUsagePercent}%
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{health?.cpuCount} Cores</span>
            </div>

            <div className="card stat-card">
              <span className="stat-label">RAM Consumption</span>
              <span className="stat-value" style={{ color: 'var(--accent-purple)' }}>
                {health?.memoryUsedMb} MB
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Of {health?.memoryTotalMb} MB Total</span>
            </div>

            <div className="card stat-card">
              <span className="stat-label">Disk Workspace Used</span>
              <span className="stat-value" style={{ color: 'var(--accent-green)' }}>
                {health?.diskUsedGb} GB
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Of {health?.diskTotalGb} GB Total</span>
            </div>

            <div className="card stat-card">
              <span className="stat-label">Active Agent Subprocesses</span>
              <span className="stat-value" style={{ color: 'var(--accent-amber)' }}>
                {health?.activeProcesses}
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>PicoClaw Go runtimes</span>
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '16px' }}>
              🖥️ Host Diagnostics & Environment
            </h3>

            <div className="grid-2">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Hostname</span>
                  <span style={{ fontWeight: 600 }}>{health?.hostname}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Architecture</span>
                  <span style={{ fontWeight: 600 }}>{health?.platform}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Process Supervisor</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent-green)' }}>Node.js ChildProcess</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>PicoClaw Engine</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>{health?.picoClawVersion}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Database Engine</span>
                  <span style={{ fontWeight: 600 }}>SQLite (Prisma ORM)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>System Uptime</span>
                  <span style={{ fontWeight: 600 }}>{Math.floor((health?.uptimeSeconds || 0) / 3600)} hours</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
