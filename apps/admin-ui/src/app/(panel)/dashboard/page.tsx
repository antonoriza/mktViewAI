'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatUptime } from '@mktviewai/shared';
import { fetchApi } from '../../../lib/api-client';

interface Overview {
  totalTenants: number;
  activeTenants: number;
  stoppedTenants: number;
  errorTenants: number;
  systemCpu: number;
  systemMemoryUsedMb: number;
  systemMemoryTotalMb: number;
  activeProcessesCount: number;
}

interface ClientRow {
  id: string;
  name: string;
  status: string;
  llmProvider: string;
  llmModel: string;
  process?: {
    status: string;
    uptimeSeconds: number;
    pid: number | null;
  } | null;
}

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [overviewRes, clientsRes] = await Promise.all([
      fetchApi<Overview>('/admin/overview'),
      fetchApi<ClientRow[]>('/tenants'),
    ]);

    if (overviewRes.success && overviewRes.data) setOverview(overviewRes.data);
    else if (overviewRes.error) setErrorMsg(overviewRes.error);
    if (clientsRes.success && clientsRes.data) setClients(clientsRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cpuPct = overview?.systemCpu;
  const cpuOk = cpuPct == null || cpuPct < 70;

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Resumen General del Negocio</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
            Clientes, salud del servidor y consumo de IA en tiempo real
          </p>
        </div>
        <Link href="/tenants" className="btn btn-primary">
          Aprovisionar Cliente
        </Link>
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

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Clientes Totales</span>
            <span style={{ fontSize: '1.2rem' }}>👥</span>
          </div>
          <div className="kpi-value">{overview ? overview.totalTenants : '—'}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {overview ? `${overview.activeTenants} activos · ${overview.stoppedTenants} detenidos · ${overview.errorTenants} con error` : 'Cargando…'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Instancias Activas</span>
            <span style={{ fontSize: '1.2rem' }}>⚙️</span>
          </div>
          <div className="kpi-value">{overview ? overview.activeProcessesCount : '—'}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Procesos del agente en ejecución</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Carga CPU del Servidor</span>
            <span style={{ fontSize: '1.2rem' }}>🖥️</span>
          </div>
          <div className="kpi-value" style={{ color: cpuOk ? 'var(--text-primary)' : 'var(--accent-red)' }}>
            {overview ? `${overview.systemCpu.toFixed(1)}%` : '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{cpuOk ? 'Dentro del rango normal' : 'Carga elevada detectada'}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Memoria Usada</span>
            <span style={{ fontSize: '1.2rem' }}>💾</span>
          </div>
          <div className="kpi-value">
            {overview ? `${Math.round(overview.systemMemoryUsedMb / 1024)} GB` : '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {overview ? `de ${Math.round(overview.systemMemoryTotalMb / 1024)} GB totales` : 'Cargando…'}
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Clientes Aprovisionados</h3>
          <Link href="/tenants" style={{ fontSize: '0.85rem', color: 'var(--accent-purple)', fontWeight: 600 }}>
            Ver todos →
          </Link>
        </div>

        {loading ? (
          <div style={{ color: 'var(--text-muted)', padding: '20px 0' }}>Cargando datos de clientes…</div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Proveedor / Modelo</th>
                  <th>Estado del Servicio</th>
                  <th>Uptime</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clients.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                      Aún no hay clientes aprovisionados.
                    </td>
                  </tr>
                ) : (
                  clients.map((c) => {
                    const running = c.process?.status === 'running';
                    return (
                      <tr key={c.id}>
                        <td style={{ fontWeight: 600 }}>{c.name}</td>
                        <td>
                          <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>
                            {c.llmProvider}
                          </span>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{c.llmModel}</div>
                        </td>
                        <td>
                          <span
                            style={{
                              padding: '4px 10px',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              background: running ? 'var(--accent-green-bg)' : 'var(--accent-red-bg)',
                              color: running ? 'var(--accent-green)' : 'var(--accent-red)',
                              border: `1px solid ${running ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                            }}
                          >
                            {running ? 'Conectado' : c.status === 'error' ? 'Error' : 'Desconectado'}
                          </span>
                        </td>
                        <td>{formatUptime(c.process?.uptimeSeconds)}</td>
                        <td>
                          <Link href={{ pathname: '/tenants', query: { client: c.id } }} style={{ fontSize: '0.85rem', color: 'var(--accent-purple)', fontWeight: 600 }}>
                            Inspeccionar →
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}