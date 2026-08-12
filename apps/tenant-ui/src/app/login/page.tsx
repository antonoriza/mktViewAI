'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchApi } from '../../lib/api-client';

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<'client' | 'admin'>('client');
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [email, setEmail] = useState('admin@mktview.ai');
  const [password, setPassword] = useState('mktview-owner-2026');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    loadClients();
  }, []);

  async function loadClients() {
    const res = await fetchApi<any[]>('/tenants');
    if (res.success && res.data && res.data.length > 0) {
      setClients(res.data);
      setSelectedClientId(res.data[0].id);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const payload =
      role === 'client'
        ? { clientId: selectedClientId, role: 'CLIENT' }
        : { email, password, role: 'ADMIN' };

    const res = await fetchApi<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    setLoading(false);

    if (res.success && res.data) {
      localStorage.setItem('mkt_token', res.data.token);
      localStorage.setItem('mkt_user', JSON.stringify(res.data.user));
      if (res.data.client) {
        localStorage.setItem('mkt_client', JSON.stringify(res.data.client));
      }

      if (res.data.user.role === 'ADMIN') {
        window.location.href = 'http://localhost:3003/';
      } else {
        router.push('/');
      }
    } else {
      setErrorMsg(res.error || 'Error al iniciar sesión');
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0B0F17',
        backgroundImage: 'radial-gradient(circle at 50% 20%, rgba(59, 130, 246, 0.15), transparent 70%)',
        padding: '24px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: '#151D2A',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '16px',
          padding: '40px 32px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              background: 'linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem',
              margin: '0 auto 16px auto',
              boxShadow: '0 0 25px rgba(59, 130, 246, 0.3)',
            }}
          >
            ⚡
          </div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.02em', marginBottom: '6px' }}>
            mktViewAI Platform
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#94A3B8' }}>
            Iniciar Sesión — Autenticación Real de Producción
          </p>
        </div>

        {errorMsg && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#EF4444',
              padding: '12px 14px',
              borderRadius: '8px',
              fontSize: '0.85rem',
              marginBottom: '20px',
            }}
          >
            ⚠️ {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin}>
          {/* Role Tabs */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', background: '#111723', padding: '4px', borderRadius: '8px' }}>
            <button
              type="button"
              onClick={() => setRole('client')}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: '6px',
                border: 'none',
                background: role === 'client' ? '#3B82F6' : 'transparent',
                color: role === 'client' ? '#FFF' : '#94A3B8',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              👤 Acceso Cliente
            </button>
            <button
              type="button"
              onClick={() => setRole('admin')}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: '6px',
                border: 'none',
                background: role === 'admin' ? '#8B5CF6' : 'transparent',
                color: role === 'admin' ? '#FFF' : '#94A3B8',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              👑 Administrador
            </button>
          </div>

          {role === 'client' ? (
            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label className="form-label">Seleccionar Cuenta de Cliente</label>
              {clients.length > 0 ? (
                <select
                  className="form-input"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  style={{ height: '46px' }}
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.llmProvider.toUpperCase()})
                    </option>
                  ))}
                </select>
              ) : (
                <div style={{ color: '#94A3B8', fontSize: '0.85rem' }}>
                  No hay clientes creados. Accede como Admin para aprovisionar uno.
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Correo Administrador</label>
                <input
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Contraseña</label>
                <input
                  type="password"
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || (role === 'client' && clients.length === 0)}
            style={{
              width: '100%',
              height: '46px',
              fontSize: '0.92rem',
              borderRadius: '8px',
              background: role === 'admin' ? '#8B5CF6' : '#3B82F6',
            }}
          >
            {loading ? 'Verificando credenciales...' : role === 'client' ? 'Entrar al Panel de Cliente 🚀' : 'Entrar a Console Admin 👑'}
          </button>
        </form>
      </div>
    </div>
  );
}
