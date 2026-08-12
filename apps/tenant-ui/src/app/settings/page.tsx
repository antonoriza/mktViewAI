'use client';

import { useEffect, useState } from 'react';
import { LLM_MODELS } from '@mktviewai/shared';
import { fetchApi } from '../../lib/api-client';

export default function SettingsPage() {
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('openrouter');
  const [model, setModel] = useState('openai/gpt-4o-mini');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    if (selectedClientId) {
      const client = clients.find((c) => c.id === selectedClientId);
      if (client) {
        setName(client.name);
        setProvider(client.llmProvider);
        setModel(client.llmModel);
      }
    }
  }, [selectedClientId, clients]);

  async function loadClients() {
    const res = await fetchApi<any[]>('/tenants');
    if (res.success && res.data && res.data.length > 0) {
      setClients(res.data);
      setSelectedClientId(res.data[0].id);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClientId) return;

    setSaving(true);
    setMessage('');

    const payload: any = {
      name,
      llmProvider: provider,
      llmModel: model,
    };

    const res = await fetchApi(`/tenants/${selectedClientId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    setSaving(false);
    if (res.success) {
      setMessage('✅ Configuración guardada correctamente.');
      loadClients();
    } else {
      setMessage(`❌ Error: ${res.error || 'No se pudo guardar la configuración'}`);
    }
  }

  const availableModels = LLM_MODELS.filter((m) => m.provider === provider);

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Configuración de tu Servicio de IA</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Ajustes generales de tu cuenta de Inteligencia Artificial
          </p>
        </div>

        <div className="tenant-selector">
          <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Cliente:</label>
          <select
            className="select-input"
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card" style={{ maxWidth: '650px' }}>
        {/* Managed API Key Notice Banner */}
        <div
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-md)',
            marginBottom: '24px',
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ fontSize: '1.5rem' }}>🔒</div>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--accent-green)', fontSize: '0.95rem' }}>
              Credenciales de IA Gestionadas Centralmente
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Tu API Key del proveedor está configurada y protegida de forma privada por tu Administrador. Estado: <strong>IA CONECTADA 🟢</strong>
            </div>
          </div>
        </div>

        {message && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 'var(--radius-sm)',
              marginBottom: '20px',
              background: message.startsWith('✅') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              border: `1px solid ${message.startsWith('✅') ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
              fontSize: '0.9rem',
            }}
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Nombre de tu Servicio</label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Motor de IA Asignado</label>
            <select
              className="form-input"
              value={provider}
              onChange={(e) => {
                const newProv = e.target.value;
                setProvider(newProv);
                const first = LLM_MODELS.find((m) => m.provider === newProv);
                if (first) setModel(first.model);
              }}
            >
              <option value="openrouter">OpenRouter API (Modelos Multiproveedor)</option>
              <option value="opencode">OpenCode API (Motor Especializado)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Modelo Activo</label>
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

          <div style={{ marginTop: '24px', display: 'flex', gap: '12px' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : '💾 Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
