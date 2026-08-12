'use client';

import { useEffect, useState } from 'react';
import type { LLMProvider } from '@mktviewai/shared';
import { LLM_MODELS } from '@mktviewai/shared';
import { fetchApi } from '../../lib/api-client';

export default function TenantsControlPage() {
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [provider, setProvider] = useState<LLMProvider>('openrouter');
  const [model, setModel] = useState('openai/gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadClients();
  }, []);

  async function loadClients() {
    setLoading(true);
    const res = await fetchApi<any[]>('/tenants');
    if (res.success && res.data) {
      setClients(res.data);
    }
    setLoading(false);
  }

  async function handleAction(id: string, action: 'start' | 'stop' | 'restart') {
    await fetchApi(`/tenants/${id}/${action}`, { method: 'POST' });
    loadClients();
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Estás seguro de eliminar este cliente y finalizar su servicio de IA?')) return;
    await fetchApi(`/tenants/${id}`, { method: 'DELETE' });
    loadClients();
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !apiKey) return;

    setCreating(true);
    const res = await fetchApi('/tenants', {
      method: 'POST',
      body: JSON.stringify({
        name,
        llmProvider: provider,
        llmModel: model,
        llmApiKey: apiKey,
      }),
    });

    setCreating(false);

    if (res.success) {
      setShowModal(false);
      setName('');
      setApiKey('');
      loadClients();
    } else {
      alert(`Error al crear cliente: ${res.error || 'Error desconocido'}`);
    }
  }

  const availableModels = LLM_MODELS.filter((m) => m.provider === provider);

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Gestión de Clientes</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Aprovisiona, inspecciona y administra las instancias de IA de tus clientes
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          ➕ Aprovisionar Nuevo Cliente
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ color: 'var(--text-muted)' }}>Cargando tabla de clientes...</div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Proveedor / Modelo</th>
                  <th>Estado del Servicio</th>
                  <th>Memoria</th>
                  <th>Uptime</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => {
                  const isRunning = c.status === 'active' || c.process?.status === 'running';
                  return (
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
                            padding: '4px 12px',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            background: isRunning ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: isRunning ? 'var(--accent-green)' : 'var(--accent-red)',
                            border: `1px solid ${isRunning ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                          }}
                        >
                          {isRunning ? '🟢 IA Conectada' : '🔴 IA Desconectada'}
                        </span>
                      </td>
                      <td>{c.process?.memoryMb || 10} MB</td>
                      <td>{c.process?.uptimeSeconds || 0}s</td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          {isRunning ? (
                            <>
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                onClick={() => handleAction(c.id, 'restart')}
                              >
                                🔄 Reiniciar
                              </button>
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                onClick={() => handleAction(c.id, 'stop')}
                              >
                                ⏹️ Pausar
                              </button>
                            </>
                          ) : (
                            <button
                              className="btn btn-primary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                              onClick={() => handleAction(c.id, 'start')}
                            >
                              ▶️ Conectar
                            </button>
                          )}
                          <button
                            className="btn btn-danger"
                            style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                            onClick={() => handleDelete(c.id)}
                          >
                            🗑️ Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Aprovisionar Nuevo Cliente */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '16px' }}>
              Aprovisionar Servicio para Nuevo Cliente
            </h3>

            <form onSubmit={handleCreateClient}>
              <div className="form-group">
                <label className="form-label">Nombre del Cliente / Empresa</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="ej. Empresa X"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Proveedor de IA</label>
                <select
                  className="form-input"
                  value={provider}
                  onChange={(e) => {
                    const newProv = e.target.value as LLMProvider;
                    setProvider(newProv);
                    const first = LLM_MODELS.find((m) => m.provider === newProv);
                    if (first) setModel(first.model);
                  }}
                >
                  <option value="openrouter">OpenRouter API (Recomendado Multiproveedor)</option>
                  <option value="opencode">OpenCode API</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Modelo Asignado</label>
                <select
                  className="form-input"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  {availableModels.map((m) => (
                    <option key={m.model} value={m.model}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">API Key del Proveedor (Encriptada AES-256-GCM)</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="sk-or-v1-..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  required
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Esta llave es privada, solo la administras tú y nunca se le muestra al cliente.
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                  disabled={creating}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Aprovisionando...' : 'Aprovisionar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
