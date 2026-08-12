'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SystemHealth } from '@mktviewai/shared';
import { fetchApi } from '../../../lib/api-client';

interface HostSnapshot {
  id: string;
  timestamp: string;
  cpuPercent: number;
  memoryMb: number;
  activeProcesses: number;
}

export default function SystemPage() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [snapshots, setSnapshots] = useState<HostSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSystem = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [hRes, sRes] = await Promise.all([
      fetchApi<SystemHealth>('/admin/system'),
      fetchApi<HostSnapshot[]>('/admin/snapshots'),
    ]);

    if (hRes.success && hRes.data) setHealth(hRes.data);
    else if (hRes.error) setErrorMsg(hRes.error);
    if (sRes.success && sRes.data) setSnapshots(sRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSystem();
  }, [loadSystem]);

  const latest = snapshots[snapshots.length - 1];
  const cpuOk = health?.cpuUsagePercent == null || health.cpuUsagePercent < 70;

  if (loading) {
    return (
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Salud del Servidor</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Cargando diagnóstico del sistema…</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Salud del Servidor</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            CPU, memoria, disco y supervisión de procesos en tiempo real
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadSystem}>
          Actualizar Datos
        </button>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '20px',
            background: 'var(--accent-red-bg)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: 'var(--accent-red)',
            fontSize: '0.88rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="stat-card">
          <span className="stat-label">Utilización de CPU</span>
          <span className="stat-value" style={{ color: cpuOk ? 'var(--accent-cyan)' : 'var(--accent-red)' }}>
            {health?.cpuUsagePercent != null ? `${health.cpuUsagePercent.toFixed(1)}%` : '—'}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{health?.cpuCount ?? '—'} núcleos</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Consumo de RAM</span>
          <span className="stat-value" style={{ color: 'var(--accent-purple)' }}>
            {health?.memoryUsedMb != null ? `${health.memoryUsedMb.toLocaleString('es')} MB` : '—'}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {health?.memoryTotalMb != null ? `de ${Math.round(health.memoryTotalMb / 1024)} GB totales` : ''}
          </span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Espacio en Disco</span>
          <span className="stat-value" style={{ color: 'var(--accent-green)' }}>
            {health?.diskUsedGb != null ? `${health.diskUsedGb.toFixed(1)} GB` : '—'}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {health?.diskTotalGb != null ? `de ${health.diskTotalGb.toFixed(1)} GB` : ''}
          </span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Procesos de Agente Activos</span>
          <span className="stat-value" style={{ color: 'var(--accent-amber)' }}>
            {health?.activeProcesses ?? '—'}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Supervisados por el control plane</span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '16px' }}>Diagnóstico del Host</h3>

        <div className="grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Hostname</span>
              <span style={{ fontWeight: 600 }}>{health?.hostname || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Plataforma</span>
              <span style={{ fontWeight: 600 }}>{health?.platform || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Supervisor de Procesos</span>
              <span style={{ fontWeight: 600, color: 'var(--accent-green)' }}>Node.js ChildProcess</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Motor del Agente</span>
              <span style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>{health?.agentEngineVersion || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Base de Datos</span>
              <span style={{ fontWeight: 600 }}>SQLite (Prisma ORM)</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Uptime del Servidor</span>
              <span style={{ fontWeight: 600 }}>
                {health?.uptimeSeconds != null ? `${Math.floor(health.uptimeSeconds / 3600)} h ${Math.floor((health.uptimeSeconds % 3600) / 60)} m` : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {latest && (
        <div className="card" style={{ marginTop: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '16px' }}>Último Snapshot del Host</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Registrado el {new Date(latest.timestamp).toLocaleString('es')} — los snapshots se capturan cada minuto.
          </p>
          <div className="grid-4">
            <div className="stat-card">
              <span className="stat-label">CPU</span>
              <span className="stat-value" style={{ fontSize: '1.2rem' }}>{latest.cpuPercent.toFixed(1)}%</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Memoria</span>
              <span className="stat-value" style={{ fontSize: '1.2rem' }}>{latest.memoryMb.toLocaleString('es')} MB</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Procesos Activos</span>
              <span className="stat-value" style={{ fontSize: '1.2rem' }}>{latest.activeProcesses}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Snapshots Guardados</span>
              <span className="stat-value" style={{ fontSize: '1.2rem' }}>{snapshots.length}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}