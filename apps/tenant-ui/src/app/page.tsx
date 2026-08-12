'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '../lib/api-client';

export default function ClientDashboardPage() {
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    setLoading(true);
    const res = await fetchApi<any[]>('/tenants');
    if (res.success && res.data && res.data.length > 0) {
      setClients(res.data);

      const storedClientId = localStorage.getItem('active_client_id');
      const found = res.data.find((c) => c.id === storedClientId) || res.data[0];
      setSelectedClient(found);
    }
    setLoading(false);
  }

  async function handleToggleStatus(action: 'start' | 'stop' | 'restart') {
    if (!selectedClient) return;
    setActionLoading(true);
    await fetchApi(`/tenants/${selectedClient.id}/${action}`, { method: 'POST' });
    await loadDashboardData();
    setActionLoading(false);
  }

  const isRunning = selectedClient?.status === 'active' || selectedClient?.process?.status === 'running';

  return (
    <div>
      {/* Header Banner */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Estado de tu Asistente de IA</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
            Monitorea la conexión y operatividad de tu servicio de Inteligencia Artificial
          </p>
        </div>

        {clients.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Cuenta Cliente:</span>
            <select
              className="form-input"
              value={selectedClient?.id || ''}
              onChange={(e) => {
                const found = clients.find((c) => c.id === e.target.value);
                if (found) {
                  setSelectedClient(found);
                  localStorage.setItem('active_client_id', found.id);
                }
              }}
              style={{ width: '220px', height: '38px' }}
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-muted)' }}>Cargando estado del servicio...</div>
      ) : selectedClient ? (
        <>
          {/* Main Status Panel */}
          <div className="card-panel">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h3 style={{ fontSize: '1.4rem', fontWeight: 700 }}>{selectedClient.name}</h3>
                  <span
                    style={{
                      padding: '6px 14px',
                      borderRadius: '20px',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      background: isRunning ? 'var(--accent-green-bg)' : 'var(--accent-red-bg)',
                      color: isRunning ? 'var(--accent-green)' : 'var(--accent-red)',
                      border: `1px solid ${isRunning ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                    }}
                  >
                    {isRunning ? '🟢 IA CONECTADA' : '🔴 IA DESCONECTADA'}
                  </span>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '6px' }}>
                  Servicio activo gestionado centralmente por tu administrador.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                {isRunning ? (
                  <>
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleToggleStatus('restart')}
                      disabled={actionLoading}
                    >
                      🔄 Reiniciar Conexión
                    </button>
                    <button
                      className="btn btn-danger"
                      onClick={() => handleToggleStatus('stop')}
                      disabled={actionLoading}
                    >
                      ⏹️ Pausar IA
                    </button>
                  </>
                ) : (
                  <button
                    className="btn btn-primary"
                    onClick={() => handleToggleStatus('start')}
                    disabled={actionLoading}
                  >
                    ▶️ Conectar Asistente
                  </button>
                )}
              </div>
            </div>

            {/* KPI Cards Grid */}
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Estado del Servicio</span>
                  <span>⚡</span>
                </div>
                <div className="kpi-value" style={{ color: isRunning ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                  {isRunning ? 'ONLINE' : 'OFFLINE'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Respuesta automática activa</div>
              </div>

              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Proveedor de Modelo</span>
                  <span>🤖</span>
                </div>
                <div className="kpi-value" style={{ color: 'var(--accent-cyan)' }}>
                  {selectedClient.llmProvider.toUpperCase()}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{selectedClient.llmModel}</div>
              </div>

              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Tiempo Activo</span>
                  <span>⏱️</span>
                </div>
                <div className="kpi-value">{selectedClient.process?.uptimeSeconds || 0}s</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Estabilidad garantizada</div>
              </div>

              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Seguridad de Datos</span>
                  <span>🛡️</span>
                </div>
                <div className="kpi-value" style={{ color: 'var(--accent-blue)' }}>ENCRIPTADO</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Privacidad de cliente activa</div>
              </div>
            </div>
          </div>

          {/* Quick Actions Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            <div className="card-panel">
              <h4 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '16px' }}>💡 Acceso Rápido</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <Link href="/chat" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
                  💬 Abrir Chat Directo con tu IA
                </Link>
                <Link href="/settings" className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
                  ⚙️ Ver Configuración del Servicio
                </Link>
              </div>
            </div>

            <div className="card-panel">
              <h4 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '16px' }}>🛡️ Garantía de Servicio</h4>
              <ul style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.8, paddingLeft: '18px' }}>
                <li>Tu API Key es administrada y protegida de forma privada.</li>
                <li>Conectado mediante OpenRouter / OpenCode API de alta velocidad.</li>
                <li>Monitoreo continuo de conexión 24/7.</li>
              </ul>
            </div>
          </div>
        </>
      ) : (
        <div style={{ color: 'var(--text-muted)' }}>No hay ninguna cuenta de cliente disponible.</div>
      )}
    </div>
  );
}
