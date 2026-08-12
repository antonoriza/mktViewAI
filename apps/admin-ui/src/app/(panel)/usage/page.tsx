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

export default function UsagePage() {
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
      setErrorMsg(res.error || 'No se pudieron cargar las métricas de consumo.');
    }
    setLoading(false);
  }

  const totalRequests = usageList.reduce((acc, u) => acc + u.totalRequests, 0);
  const totalTokens = usageList.reduce((acc, u) => acc + u.totalTokensUsed, 0);
  const totalCost = usageList.reduce((acc, u) => acc + u.estimatedCostUsd, 0);
  const costPerToken = totalTokens > 0 ? (totalCost / totalTokens) * 1000 : 0;

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Métricas de Consumo</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Llamadas, tokens y costos reales registrados por proveedor IA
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
          <span className="stat-label">Llamadas Totales</span>
          <span className="stat-value" style={{ color: 'var(--accent-cyan)' }}>
            {totalRequests.toLocaleString('es')}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Suma de todos los clientes</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Tokens Consumidos</span>
          <span className="stat-value" style={{ color: 'var(--accent-purple)' }}>
            {totalTokens.toLocaleString('es')}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Entrada + salida</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Costo Estimado de API</span>
          <span className="stat-value" style={{ color: 'var(--accent-green)' }}>
            ${totalCost.toFixed(4)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Según tarifas por modelo</span>
        </div>

        <div className="stat-card">
          <span className="stat-label">Costo Promedio / 1k Tokens</span>
          <span className="stat-value" style={{ fontSize: '1.2rem' }}>
            ${costPerToken.toFixed(4)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Media ponderada del periodo</span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '16px' }}>Desglose por Cliente</h3>

        {loading ? (
          <div style={{ color: 'var(--text-muted)' }}>Cargando métricas de consumo…</div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Proveedor / Modelo</th>
                  <th>Llamadas</th>
                  <th>Tokens Consumidos</th>
                  <th>Costo Estimado ($)</th>
                </tr>
              </thead>
              <tbody>
                {usageList.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                      Sin consumo registrado aún. Los datos aparecen cuando los clientes usan el chat.
                    </td>
                  </tr>
                ) : (
                  usageList.map((u) => (
                    <tr key={u.tenantId}>
                      <td style={{ fontWeight: 600 }}>{u.tenantName}</td>
                      <td>
                        <span style={{ color: 'var(--accent-cyan)' }}>{u.llmProvider}</span>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.llmModel}</div>
                      </td>
                      <td>{u.totalRequests.toLocaleString('es')}</td>
                      <td style={{ fontWeight: 600 }}>{u.totalTokensUsed.toLocaleString('es')}</td>
                      <td style={{ color: 'var(--accent-green)', fontWeight: 600 }}>${u.estimatedCostUsd.toFixed(4)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}