'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { attemptLogin, ADMIN_PORTAL_URL, useRedirectIfLoggedIn } from '../../../lib/session-guard';

// ── Dev-only quick login ────────────────────────────────────────────────
// Enabled solely by NEXT_PUBLIC_DEV_QUICKLOGIN in apps/tenant-ui/.env.local.
// To disable in any environment, remove that flag (or set it to "false").
// The NODE_ENV guard guarantees it never ships in a production build.
const DEV_QUICKLOGIN = process.env.NEXT_PUBLIC_DEV_QUICKLOGIN === 'true';
const DEV_ACCOUNTS: { label: string; email: string; password: string }[] = (() => {
  try {
    return JSON.parse(process.env.NEXT_PUBLIC_DEV_ACCOUNTS || '[]');
  } catch {
    return [];
  }
})();
const SHOW_DEV_QUICKLOGIN =
  DEV_QUICKLOGIN && DEV_ACCOUNTS.length > 0 && process.env.NODE_ENV !== 'production';
// ────────────────────────────────────────────────────────────────────────

export default function LoginPage() {
  const router = useRouter();
  const redirecting = useRedirectIfLoggedIn('CLIENT');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const result = await attemptLogin(email, password);
    setLoading(false);

    if (result.ok) {
      const role = result.user?.role;
      if (role === 'CLIENT') {
        router.replace('/dashboard');
        return;
      }
      if (role === 'ADMIN') {
        const adminBase = (ADMIN_PORTAL_URL || '/admin').replace(/\/$/, '');
        window.location.href = `${adminBase}/dashboard`;
        return;
      }
      setErrorMsg(result.error || 'No se pudo iniciar sesión.');
      return;
    }

    setErrorMsg(result.error || 'No se pudo iniciar sesión.');
  }

  if (redirecting) return null;

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <div className="logo-mark">⚡</div>
          <h2>mktViewAI</h2>
          <p>Panel del cliente</p>
        </div>

        {SHOW_DEV_QUICKLOGIN && (
          <div className="form-group">
            <label className="form-label" htmlFor="dev-account">
              Cuentas de desarrollo
            </label>
            <select
              id="dev-account"
              className="form-input"
              value=""
              onChange={(e) => {
                const acc = DEV_ACCOUNTS[Number(e.target.value)];
                if (acc) {
                  setEmail(acc.email);
                  setPassword(acc.password);
                }
              }}
            >
              <option value="">Selecciona una cuenta…</option>
              {DEV_ACCOUNTS.map((acc, i) => (
                <option key={i} value={i}>
                  {acc.label} — {acc.email}
                </option>
              ))}
            </select>
          </div>
        )}

        {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              className="form-input"
              placeholder="tu@empresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: '24px' }}>
            <label className="form-label" htmlFor="password">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', height: '46px', fontSize: '0.92rem' }}>
            {loading ? 'Iniciando sesión…' : 'Iniciar sesión'}
          </button>
        </form>
      </div>
    </div>
  );
}
