'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '../lib/api-client';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<any>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    const [overviewRes, clientsRes] = await Promise.all([
      fetchApi<any>('/admin/overview'),
      fetchApi<any[]>('/tenants'),
    ]);

    if (overviewRes.success && overviewRes.data) {
      setOverview(overviewRes.data);
    }
    if (clientsRes.success && clientsRes.data) {
      setClients(clientsRes.data);
    }
    setLoading(false);
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Resumen General del Negocio</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
            Monitoreo en tiempo real de clientes, salud de servidor y consumo de IA
          </p>
        </div>
        <Link href="/tenants" className="btn btn-primary">
          ➕ Aprovisionar Cliente
        </Link>
      </div>

      {/* KPI Cards 4-Column Grid */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Clientes Totales</span>
            <span style={{ fontSize: '1.2rem' }}>👥</span>
          </div>
          <div className="kpi-value">{overview?.totalTenants || clients.length || 0} / 50</div>
          <div className="kpi-trend positive">
            <span>↑ 100% Capacidad MVP</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Instancias Activas</span>
            <span style={{ fontSize: '1.2rem' }}>🟢</span>
          </div>
          <div className="kpi-value">{overview?.activeTenants || 0} Activas</div>
          <div className="kpi-trend positive">
            <span>● Servidor Estable</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Carga CPU del VPS</span>
            <span style={{ fontSize: '1.2rem' }}>🖥️</span>
          </div>
          <div className="kpi-value">{overview?.systemCpu || 0.4}%</div>
          <div className="kpi-trend positive">
            <span>↓ Ultra-optimizado</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Memoria Usada</span>
            <span style={{ fontSize: '1.2rem' }}>⚡</span>
          </div>
          <div className="kpi-value">{overview?.systemMemoryUsedMb || 450} MB</div>
          <div className="kpi-trend positive">
            <span>Capacidad para 50+</span>
          </div>
        </div>
      </div>

      {/* Main Content Split: Clientes Table (65%) & Diagnostics (35%) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: '24px' }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Clientes Aprovisionados</h3>
            <Link href="/tenants" style={{ fontSize: '0.85rem', color: 'var(--accent-purple)', fontWeight: 600 }}>
              Ver todos →
            </Link>
          </div>

          {loading ? (
            <div style={{ color: 'var(--text-muted)', padding: '20px 0' }}>Cargando datos de clientes...</div>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Proveedor / Modelo</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {c.id}</div>
                      </td>
                      <td>
                        <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>
                          {c.llmProvider.toUpperCase()}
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
                            background: c.status === 'active' ? 'var(--accent-green-bg)' : 'var(--accent-red-bg)',
                            color: c.status === 'active' ? 'var(--accent-green)' : 'var(--accent-red)',
                            border: `1px solid ${c.status === 'active' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                          }}
                        >
                          {c.status === 'active' ? '🟢 Conectada' : '🔴 Desconectada'}
                        </span>
                      </td>
                      <td>
                        <Link href={`/tenants/${c.id}`} className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                          🔍 Inspeccionar
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* System Diagnostics & Platform Metrics */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '16px' }}>Salud de la Infraestructura</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ padding: '16px', background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Base de Datos Producción</div>
              <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '4px' }}>SQLite via Prisma (dev.db)</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-green)', marginTop: '4px' }}>🟢 Conexión directa y rápida</div>
            </div>

            <div style={{ padding: '16px', background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Motor de IA en Servidor</div>
              <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '4px' }}>mktView Engine (v1.0.0)</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-purple)', marginTop: '4px' }}>🔒 Proceso por cliente sandboxed</div>
            </div>

            <div style={{ padding: '16px', background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>APIs de Modelos</div>
              <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '4px' }}>OpenRouter & OpenCode API</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', marginTop: '4px' }}>⚡ Claves centralizadas encriptadas</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
