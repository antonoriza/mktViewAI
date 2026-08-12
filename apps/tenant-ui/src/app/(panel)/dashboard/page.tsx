'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '../../../lib/api-client';

interface Connectivity {
  connected: boolean;
  checkedAt: string;
  error?: string | null;
}

interface ClientData {
  id: string;
  name: string;
  status: string;
  llmProvider: string;
  llmModel: string;
  connectivity?: Connectivity;
}

export default function ClientDashboardPage() {
  const [client, setClient] = useState<ClientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    const res = await fetchApi<ClientData[]>('/tenants');
    setLoading(false);

    if (res.success && res.data) {
      setClient(res.data[0] || null);
      setLoadError(null);
    } else {
      setLoadError(res.error || 'No se pudo cargar el estado de tu asistente.');
    }
  }

  const connected = client?.connectivity?.connected === true;
  const checkedAt = client?.connectivity?.checkedAt;

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Estado de tu Asistente de IA</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
          Monitoreo de la conexión y operatividad de tu servicio de inteligencia artificial
        </p>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-muted)' }}>Cargando estado del servicio…</div>
      ) : loadError ? (
        <div
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-red-bg)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: 'var(--accent-red)',
            fontSize: '0.9rem',
          }}
        >
          {loadError}
        </div>
      ) : client ? (
        <>
          <div className="card-panel">
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 700 }}>{client.name}</h3>
                <span
                  style={{
                    padding: '6px 14px',
                    borderRadius: '20px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    background: connected ? 'var(--accent-green-bg)' : 'var(--accent-red-bg)',
                    color: connected ? 'var(--accent-green)' : 'var(--accent-red)',
                    border: `1px solid ${connected ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                  }}
                >
                  {connected ? 'IA CONECTADA' : 'IA DESCONECTADA'}
                </span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '8px', lineHeight: 1.5 }}>
                {connected
                  ? 'Tu asistente está operativo y respondiendo a través del proveedor configurado.'
                  : client.connectivity?.error
                    ? client.connectivity.error
                    : 'Tu asistente no está operativo en este momento.'}
              </p>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Estado del Servicio</span>
                  <span>⚡</span>
                </div>
                <div className="kpi-value" style={{ color: connected ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                  {connected ? 'ONLINE' : 'OFFLINE'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Verificado contra el proveedor de IA
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Proveedor de Modelo</span>
                  <span>🤖</span>
                </div>
                <div className="kpi-value" style={{ color: 'var(--accent-cyan)', fontSize: '1.2rem' }}>
                  {client.llmProvider === 'openrouter' ? 'OpenRouter' : client.llmProvider === 'openai' ? 'OpenAI' : 'Anthropic'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{client.llmModel}</div>
              </div>

              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Última Verificación</span>
                  <span>🛰️</span>
                </div>
                <div className="kpi-value" style={{ fontSize: '1.2rem' }}>
                  {checkedAt ? new Date(checkedAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) : '—'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {connected ? 'Conexión confirmada' : 'Sin conexión confirmada'}
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Credenciales</span>
                  <span>🔒</span>
                </div>
                <div className="kpi-value" style={{ color: 'var(--accent-blue)', fontSize: '1.2rem' }}>
                  GESTIONADAS
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  La API Key es administrada de forma centralizada
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <div className="card-panel">
              <h4 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '16px' }}>Acceso Rápido</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <Link href="/chat" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
                  💬 Abrir Chat Directo con tu IA
                </Link>
              </div>
            </div>

            <div className="card-panel">
              <h4 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '16px' }}>Acerca de tu Servicio</h4>
              <ul style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.8, paddingLeft: '18px' }}>
                <li>La API Key de tu proveedor está cifrada y es administrada centralmente.</li>
                <li>Las respuestas se generan en tiempo real con el modelo asignado a tu cuenta.</li>
                <li>El consumo de tokens se registra para el control de tu facturación.</li>
              </ul>
            </div>
          </div>
        </>
      ) : (
        <div style={{ color: 'var(--text-muted)' }}>
          No hay un servicio de IA asignado a tu cuenta. Contacta a tu administrador.
        </div>
      )}
    </div>
  );
}