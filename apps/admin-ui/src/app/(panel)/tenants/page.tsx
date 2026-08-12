'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { LLMModelOption, LLMProvider } from '@mktviewai/shared';
import { LLM_MODELS, formatUptime } from '@mktviewai/shared';
import { fetchApi } from '../../../lib/api-client';

interface ClientRow {
  id: string;
  name: string;
  status: string;
  llmProvider: LLMProvider;
  llmModel: string;
  createdAt: string;
  updatedAt: string;
  process?: {
    status: string;
    pid: number | null;
    uptimeSeconds: number;
    memoryMb: number | null;
    restartCount: number;
    lastStarted: string | null;
    lastError: string | null;
  } | null;
}

interface ClientDetail extends ClientRow {}

type Modal = 'create' | 'drawer' | null;

export default function TenantsControlPage() {
  const router = useRouter();
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [activeClient, setActiveClient] = useState<ClientDetail | null>(null);
  const [detailLogs, setDetailLogs] = useState<string[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create form
  const [name, setName] = useState('');
  const [provider, setProvider] = useState<LLMProvider>('openrouter');
  const [model, setModel] = useState('openai/gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit agent config
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editProvider, setEditProvider] = useState<LLMProvider>('openrouter');
  const [editModel, setEditModel] = useState('');
  const [editApiKey, setEditApiKey] = useState('');
  const [editMaxMemory, setEditMaxMemory] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Row actions
  const [actionRow, setActionRow] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState<string | null>(null);

  useEffect(() => {
    loadClients();

    const params = new URLSearchParams(window.location.search);
    const clientId = params.get('client');
    if (clientId) {
      openDrawer(clientId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadClients() {
    setLoading(true);
    setPageError(null);
    const res = await fetchApi<ClientRow[]>('/tenants');
    if (res.success && res.data) {
      setClients(res.data);
    } else {
      setPageError(res.error || 'No se pudo cargar la lista de clientes.');
    }
    setLoading(false);
  }

  async function openDrawer(id: string) {
    setModal('drawer');
    setDetailLoading(true);
    setDetailLogs([]);
    const [tRes, lRes] = await Promise.all([
      fetchApi<ClientDetail>(`/tenants/${id}`),
      fetchApi<string[]>(`/tenants/${id}/logs?lines=80`),
    ]);

    if (tRes.success && tRes.data) {
      setActiveClient(tRes.data);
    } else {
      setActiveClient(null);
      setPageError(tRes.error || 'No se pudo cargar el detalle del cliente.');
    }
    if (lRes.success && lRes.data) setDetailLogs(lRes.data);
    setDetailLoading(false);
  }

  async function handleAction(id: string, action: 'start' | 'stop' | 'restart') {
    setActionRow(id);
    const res = await fetchApi(`/tenants/${id}/${action}`, { method: 'POST' });
    setActionRow(null);
    if (!res.success) {
      setPageError(res.error || `No se pudo ejecutar la acción "${action}".`);
    }
    await loadClients();
    if (modal === 'drawer' && activeClient?.id === id) await openDrawer(id);
  }

  async function handleDelete(id: string) {
    setDeletePending(id);
    const res = await fetchApi(`/tenants/${id}`, { method: 'DELETE' });
    setDeletePending(null);
    setModal(null);
    if (!res.success) {
      setPageError(res.error || 'No se pudo eliminar el cliente.');
      return;
    }
    setActiveClient(null);
    await loadClients();
  }

  const availableModels = LLM_MODELS.filter((m) => m.provider === provider);

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !apiKey.trim()) {
      setCreateError('El nombre y la API Key son obligatorios.');
      return;
    }

    setCreating(true);
    setCreateError(null);
    const res = await fetchApi('/tenants', {
      method: 'POST',
      body: JSON.stringify({
        name: name.trim(),
        llmProvider: provider,
        llmModel: model,
        llmApiKey: apiKey.trim(),
      }),
    });
    setCreating(false);

    if (res.success) {
      setModal(null);
      setName('');
      setApiKey('');
      await loadClients();
    } else {
      setCreateError(res.error || 'Error al crear el cliente.');
    }
  }

  function handleProviderChange(newProvider: LLMProvider) {
    setProvider(newProvider);
    const first = LLM_MODELS.find((m) => m.provider === newProvider);
    if (first) setModel(first.model);
  }

  function startEdit() {
    if (!activeClient) return;
    setEditName(activeClient.name);
    setEditProvider(activeClient.llmProvider);
    setEditModel(activeClient.llmModel);
    setEditApiKey('');
    setEditMaxMemory('');
    setEditError(null);
    setEditMode(true);
  }

  function handleEditProviderChange(newProvider: LLMProvider) {
    setEditProvider(newProvider);
    const first = LLM_MODELS.find((m) => m.provider === newProvider);
    if (first) setEditModel(first.model);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeClient) return;
    setSavingEdit(true);
    setEditError(null);

    const body: Record<string, unknown> = {
      name: editName.trim(),
      llmProvider: editProvider,
      llmModel: editModel,
    };
    const maxMem = editMaxMemory.trim();
    if (maxMem) body.maxMemoryMb = parseInt(maxMem, 10);
    if (editApiKey.trim()) body.llmApiKey = editApiKey.trim();

    const res = await fetchApi(`/tenants/${activeClient.id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    setSavingEdit(false);

    if (res.success) {
      setEditMode(false);
      await loadClients();
      await openDrawer(activeClient.id);
    } else {
      setEditError(res.error || 'No se pudo actualizar la configuración del agente.');
    }
  }

  function closeDrawer() {
    setModal(null);
    setActiveClient(null);
    setDetailLogs([]);
    router.replace('/tenants', { scroll: false });
  }

  return (
    <div>
      <div className="top-header">
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Gestión de Clientes</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Aprovisiona, inspecciona y administra las instancias de IA de tus clientes
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => setModal('create')}>
          Aprovisionar Nuevo Cliente
        </button>
      </div>

      {pageError && (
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
          {pageError}
          <button
            onClick={() => setPageError(null)}
            style={{ background: 'none', border: 'none', color: 'inherit', float: 'right', cursor: 'pointer', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="card">
        {loading ? (
          <div style={{ color: 'var(--text-muted)' }}>Cargando tabla de clientes…</div>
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
                {clients.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ color: 'var(--text-muted)' }}>
                      Aún no hay clientes. Aprovisiona el primero con el botón superior.
                    </td>
                  </tr>
                ) : (
                  clients.map((c) => {
                    const running = c.process?.status === 'running';
                    return (
                      <tr key={c.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{c.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{c.id.slice(0, 8)}</div>
                        </td>
                        <td>
                          <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>{c.llmProvider}</span>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{c.llmModel}</div>
                        </td>
                        <td>
                          <span
                            style={{
                              padding: '4px 12px',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              background: running ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                              color: running ? 'var(--accent-green)' : 'var(--accent-red)',
                              border: `1px solid ${running ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                            }}
                          >
                            {running ? 'Conectado' : c.status === 'error' ? 'Error' : 'Desconectado'}
                          </span>
                        </td>
                        <td>{c.process?.memoryMb != null ? `${c.process.memoryMb} MB` : '—'}</td>
                        <td>{formatUptime(c.process?.uptimeSeconds)}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {running ? (
                              <>
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                  onClick={() => handleAction(c.id, 'restart')}
                                  disabled={actionRow === c.id}
                                >
                                  {actionRow === c.id ? '…' : 'Reiniciar'}
                                </button>
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                  onClick={() => handleAction(c.id, 'stop')}
                                  disabled={actionRow === c.id}
                                >
                                  Pausar
                                </button>
                              </>
                            ) : (
                              <button
                                className="btn btn-primary"
                                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                onClick={() => handleAction(c.id, 'start')}
                                disabled={actionRow === c.id}
                              >
                                {actionRow === c.id ? '…' : 'Conectar'}
                              </button>
                            )}

                            <button
                              className="btn btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                              onClick={() => openDrawer(c.id)}
                            >
                              Detalle
                            </button>

                            {deletePending === c.id ? (
                              <>
                                <button
                                  className="btn btn-danger"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                  onClick={() => handleDelete(c.id)}
                                >
                                  ¿Confirmar?
                                </button>
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                  onClick={() => setDeletePending(null)}
                                >
                                  No
                                </button>
                              </>
                            ) : (
                              <button
                                className="btn btn-danger"
                                style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                                onClick={() => setDeletePending(c.id)}
                                disabled={actionRow === c.id}
                              >
                                Eliminar
                              </button>
                            )}
                          </div>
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

      {/* Modal: Aprovisionar Nuevo Cliente */}
      {modal === 'create' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '16px' }}>
              Aprovisionar Servicio para Nuevo Cliente
            </h3>

            {createError && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '16px',
                  background: 'var(--accent-red-bg)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: 'var(--accent-red)',
                  fontSize: '0.85rem',
                }}
              >
                {createError}
              </div>
            )}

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
                  onChange={(e) => handleProviderChange(e.target.value as LLMProvider)}
                >
                  <option value="openrouter">OpenRouter API</option>
                  <option value="openai">OpenAI API</option>
                  <option value="anthropic">Anthropic API</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Modelo Asignado</label>
                <select className="form-input" value={model} onChange={(e) => setModel(e.target.value)}>
                  {availableModels.map((m: LLMModelOption) => (
                    <option key={m.model} value={m.model}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">API Key del Proveedor (Cifrada AES-256-GCM)</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="sk-…"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  required
                  autoComplete="off"
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  La llave se almacena cifrada y nunca se muestra al cliente.
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModal(null)} disabled={creating}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Aprovisionando…' : 'Aprovisionar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Drawer: Detalle del Cliente */}
      {modal === 'drawer' && (
        <div className="modal-overlay" onClick={closeDrawer}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '860px', width: '100%' }}
          >
            {detailLoading || !activeClient ? (
              <div style={{ color: 'var(--text-muted)', padding: '24px 0', textAlign: 'center' }}>
                Cargando detalle del cliente…
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', gap: '16px', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{activeClient.name}</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      ID: {activeClient.id} · Creado: {new Date(activeClient.createdAt).toLocaleDateString('es')}
                    </p>
                  </div>
                   <div style={{ display: 'flex', gap: '10px' }}>
                     <button className="btn btn-secondary" onClick={startEdit} disabled={editMode}>
                       Editar configuración
                     </button>
                     <button
                       className="btn btn-secondary"
                       onClick={() => handleAction(activeClient.id, 'restart')}
                       disabled={actionRow === activeClient.id || editMode}
                     >
                       {actionRow === activeClient.id ? '…' : 'Reiniciar'}
                     </button>
                    {activeClient.process?.status === 'running' ? (
                      <button className="btn btn-danger" onClick={() => handleAction(activeClient.id, 'stop')}>
                        Pausar
                      </button>
                    ) : (
                      <button className="btn btn-primary" onClick={() => handleAction(activeClient.id, 'start')}>
                        Conectar
                      </button>
                    )}
                    <button className="btn btn-secondary" onClick={closeDrawer}>
                      Cerrar
                    </button>
                   </div>
                 </div>

                 {editMode && (
                   <div className="card" style={{ padding: '20px', marginBottom: '24px' }}>
                     <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '16px' }}>
                       Editar configuración del agente
                     </h4>

                     {editError && (
                       <div
                         style={{
                           padding: '12px 14px',
                           borderRadius: 'var(--radius-sm)',
                           marginBottom: '16px',
                           background: 'var(--accent-red-bg)',
                           border: '1px solid rgba(239, 68, 68, 0.3)',
                           color: 'var(--accent-red)',
                           fontSize: '0.85rem',
                         }}
                       >
                         {editError}
                       </div>
                     )}

                     <form onSubmit={handleSaveEdit}>
                       <div className="form-group">
                         <label className="form-label">Nombre del Cliente</label>
                         <input
                           type="text"
                           className="form-input"
                           value={editName}
                           onChange={(e) => setEditName(e.target.value)}
                           required
                         />
                       </div>

                       <div className="form-group">
                         <label className="form-label">Proveedor de IA</label>
                         <select
                           className="form-input"
                           value={editProvider}
                           onChange={(e) => handleEditProviderChange(e.target.value as LLMProvider)}
                         >
                           <option value="openrouter">OpenRouter API</option>
                           <option value="openai">OpenAI API</option>
                           <option value="anthropic">Anthropic API</option>
                         </select>
                       </div>

                       <div className="form-group">
                         <label className="form-label">Modelo Asignado</label>
                         <select
                           className="form-input"
                           value={editModel}
                           onChange={(e) => setEditModel(e.target.value)}
                         >
                           {LLM_MODELS.filter((m) => m.provider === editProvider).map((m: LLMModelOption) => (
                             <option key={m.model} value={m.model}>
                               {m.label}
                             </option>
                           ))}
                         </select>
                       </div>

                       <div className="form-group">
                         <label className="form-label">API Key del Proveedor (dejar en blanco para mantener)</label>
                         <input
                           type="password"
                           className="form-input"
                           placeholder="sk-…"
                           value={editApiKey}
                           onChange={(e) => setEditApiKey(e.target.value)}
                           autoComplete="off"
                         />
                       </div>

                       <div className="form-group">
                         <label className="form-label">Límite de Memoria (MB, opcional)</label>
                         <input
                           type="number"
                           className="form-input"
                           placeholder="ej. 512"
                           value={editMaxMemory}
                           onChange={(e) => setEditMaxMemory(e.target.value)}
                         />
                       </div>

                       <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                         <button
                           type="button"
                           className="btn btn-secondary"
                           onClick={() => setEditMode(false)}
                           disabled={savingEdit}
                         >
                           Cancelar
                         </button>
                         <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                           {savingEdit ? 'Guardando…' : 'Guardar cambios'}
                         </button>
                       </div>
                     </form>
                   </div>
                 )}

                 <div className="grid-4" style={{ marginBottom: '24px' }}>
                  <div className="stat-card">
                    <span className="stat-label">Proveedor LLM</span>
                    <span className="stat-value" style={{ fontSize: '1.2rem', color: 'var(--accent-cyan)' }}>
                      {activeClient.llmProvider}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{activeClient.llmModel}</span>
                  </div>

                  <div className="stat-card">
                    <span className="stat-label">Proceso</span>
                    <span className="stat-value" style={{ fontSize: '1.2rem' }}>
                      {activeClient.process?.pid ? `PID ${activeClient.process.pid}` : 'Detenido'}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Estado: {activeClient.process?.status || activeClient.status}
                    </span>
                  </div>

                  <div className="stat-card">
                    <span className="stat-label">Memoria</span>
                    <span className="stat-value" style={{ fontSize: '1.2rem', color: 'var(--accent-green)' }}>
                      {activeClient.process?.memoryMb != null ? `${activeClient.process.memoryMb} MB` : '—'}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Reinicios: {activeClient.process?.restartCount ?? 0}
                    </span>
                  </div>

                  <div className="stat-card">
                    <span className="stat-label">Uptime</span>
                    <span className="stat-value" style={{ fontSize: '1.2rem' }}>
                      {formatUptime(activeClient.process?.uptimeSeconds)}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {activeClient.process?.lastStarted
                        ? `Inicio: ${new Date(activeClient.process.lastStarted).toLocaleString('es')}`
                        : 'Sin proceso activo'}
                    </span>
                  </div>
                </div>

                {activeClient.process?.lastError && (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      marginBottom: '20px',
                      background: 'var(--accent-red-bg)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      color: 'var(--accent-red)',
                      fontSize: '0.85rem',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    Último error del proceso: {activeClient.process.lastError}
                  </div>
                )}

                <div>
                  <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '12px' }}>Registros Recientes del Agente</h4>
                  <div className="log-terminal">
                    {detailLogs.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)' }}>
                        {activeClient.process?.status === 'running'
                          ? 'El proceso está en ejecución pero aún no hay registros capturados.'
                          : 'El proceso no está en ejecución. No hay registros disponibles.'}
                      </div>
                    ) : (
                      detailLogs.map((line, idx) => (
                        <div key={idx} className="log-line">
                          {line}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                  {deletePending === activeClient.id ? (
                    <>
                      <button className="btn btn-danger" onClick={() => handleDelete(activeClient.id)}>
                        Eliminar definitivamente
                      </button>
                      <button className="btn btn-secondary" onClick={() => setDeletePending(null)} disabled={deletePending === activeClient.id}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button className="btn btn-danger" onClick={() => setDeletePending(activeClient.id)}>
                      Eliminar Cliente
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}