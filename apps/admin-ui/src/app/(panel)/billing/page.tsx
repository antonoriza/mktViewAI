'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from '../../../lib/api-client';

interface UsageRow {
  tenantId: string;
  tenantName: string;
  status: string;
  llmProvider: string;
  llmModel: string;
  totalRequests: number;
  totalTokensUsed: number;
  estimatedCostUsd: number;
}

const MONTHLY_RATE = process.env.NEXT_PUBLIC_BILLING_MONTHLY_RATE
  ? Number(process.env.NEXT_PUBLIC_BILLING_MONTHLY_RATE)
  : undefined;

export default function BillingPage() {
  const [usageList, setUsageList] = useState<UsageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    loadUsage();
  }, []);

  async function loadUsage() {
    setLoading(true);
    setErrorMsg(null);
    const res = await fetchApi<UsageRow[]>('/admin/usage');
    if (res.success && res.data) {
      setUsageList(res.data);
    } else {
      setErrorMsg(res.error || 'No se pudieron cargar los datos de facturación.');
    }
    setLoading(false);
  }

  const activeSubscriptions = usageList.filter((u) => u.status === 'active').length;
  const totalCost = usageList.reduce((acc, u) => acc + u.estimatedCostUsd, 0);
  const projectedRevenue = usageList.length * (MONTHLY_RATE ?? 0);
  const margin = projectedRevenue - totalCost;
  const marginPct = MONTHLY_RATE != null && projectedRevenue > 0 ? Math.round((margin / projectedRevenue) * 100) : null;

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Estimación de Ingresos</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Ingresos por suscripción frente al costo real de uso de LLM
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadUsage}>
          Actualizar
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
          <span className="stat-label">Suscripciones Activas</span>
          <span className="stat-value" style={{ color: 'var(--accent-purple)' }}>
            {activeSubscriptions} / {usageList.length}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cuentas de cliente aprovisionadas</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Ingreso Mensual Proyectado</span>
          <span className="stat-value" style={{ color: 'var(--accent-green)' }}>
            ${projectedRevenue.toFixed(2)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {MONTHLY_RATE != null ? `Plan fijo de $${MONTHLY_RATE.toFixed(2)}/mes` : 'Tarifa no configurada'}
          </span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Costo Total de LLM</span>
          <span className="stat-value" style={{ color: 'var(--accent-red)' }}>
            ${totalCost.toFixed(4)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Consumo real registrado</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Margen Bruto Estimado</span>
          <span className="stat-value" style={{ color: 'var(--accent-cyan)' }}>
            {marginPct != null ? `${marginPct}%` : '—'}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {MONTHLY_RATE != null && projectedRevenue > 0 ? `$${margin.toFixed(2)} después de costos de IA` : 'Tarifa no configurada'}
          </span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '12px' }}>Resumen por Cliente</h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
          La integración de pasarela de pagos se realiza por separado; estos valores sirven de base para la facturación automatizada.
        </p>

        {loading ? (
          <div style={{ color: 'var(--text-muted)' }}>Cargando datos de facturación…</div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Estado</th>
                  <th>Tarifa Mensual</th>
                  <th>Tokens Usados</th>
                  <th>Costo LLM</th>
                  <th>Margen</th>
                </tr>
              </thead>
              <tbody>
                {usageList.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ color: 'var(--text-muted)' }}>
                      Sin clientes aprovisionados todavía.
                    </td>
                  </tr>
                ) : (
                  usageList.map((u) => {
                    const perClientMargin = (MONTHLY_RATE ?? 0) - u.estimatedCostUsd;
                    return (
                      <tr key={u.tenantId}>
                        <td style={{ fontWeight: 600 }}>{u.tenantName}</td>
                        <td>
                          <span
                            style={{
                              padding: '4px 10px',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              background: u.status === 'active' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                              color: u.status === 'active' ? 'var(--accent-green)' : 'var(--accent-red)',
                            }}
                          >
                            {u.status === 'active' ? 'Activo' : u.status === 'error' ? 'Error' : 'Detenido'}
                          </span>
                        </td>
                        <td>{MONTHLY_RATE != null ? `$${MONTHLY_RATE.toFixed(2)}` : '—'}</td>
                        <td>{u.totalTokensUsed.toLocaleString('es')}</td>
                        <td style={{ color: 'var(--accent-red)' }}>${u.estimatedCostUsd.toFixed(4)}</td>
                        <td style={{ color: 'var(--accent-green)', fontWeight: 600 }}>
                          {MONTHLY_RATE != null ? `$${perClientMargin.toFixed(2)}` : '—'}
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