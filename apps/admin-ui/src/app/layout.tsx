'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import './globals.css';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [adminUser, setAdminUser] = useState<any>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('mkt_user');
    if (storedUser) {
      try {
        setAdminUser(JSON.parse(storedUser));
      } catch (e) {}
    }
  }, []);

  if (pathname === '/login') {
    return (
      <html lang="es">
        <head>
          <title>mktViewAI Admin — Iniciar Sesión</title>
          <meta name="description" content="Acceso a Console Admin mktViewAI" />
        </head>
        <body>{children}</body>
      </html>
    );
  }

  function handleLogout() {
    localStorage.removeItem('mkt_token');
    localStorage.removeItem('mkt_user');
    window.location.href = '/login';
  }

  return (
    <html lang="es">
      <head>
        <title>mktViewAI — Console Admin</title>
        <meta name="description" content="Console de administración y gestión de clientes mktViewAI." />
      </head>
      <body>
        <div className="admin-container">
          {/* Sidebar Left Navigation */}
          <aside className="sidebar">
            <div>
              <div className="sidebar-logo">
                <div className="logo-badge">M</div>
                <div className="logo-text">
                  <h1>mktViewAI</h1>
                  <span>Console Admin</span>
                </div>
              </div>

              <nav className="nav-menu">
                <Link href="/" className={`nav-item ${pathname === '/' ? 'active' : ''}`}>
                  📊 Resumen General
                </Link>
                <Link
                  href="/tenants"
                  className={`nav-item ${pathname?.startsWith('/tenants') ? 'active' : ''}`}
                >
                  👥 Gestión de Clientes
                </Link>
                <Link href="/usage" className={`nav-item ${pathname === '/usage' ? 'active' : ''}`}>
                  📈 Métricas de Consumo
                </Link>
                <Link href="/billing" className={`nav-item ${pathname === '/billing' ? 'active' : ''}`}>
                  💳 Estimación de Ingresos
                </Link>
                <Link href="/system" className={`nav-item ${pathname === '/system' ? 'active' : ''}`}>
                  🖥️ Salud del Servidor
                </Link>
              </nav>
            </div>

            {/* Bottom Admin Profile Footer */}
            <div
              style={{
                padding: '12px 14px',
                background: 'var(--bg-input)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div className="avatar-circle">
                  👑
                </div>
                <div style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                    {adminUser?.name || 'Administrador'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--accent-purple)', fontWeight: 600 }}>
                    Owner Console
                  </div>
                </div>
              </div>

              <button
                onClick={handleLogout}
                title="Cerrar Sesión"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.9rem',
                }}
              >
                🚪
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="main-wrapper">
            {/* Top Header Bar */}
            <header className="top-header-bar">
              <div className="search-container">
                <span>🔍</span>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Buscar clientes, métricas o servidores... (⌘K)"
                />
                <span className="search-shortcut">⌘K</span>
              </div>

              <div className="top-header-actions">
                {/* Engine Mode Badge */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 14px',
                    borderRadius: '20px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    background: 'rgba(139, 92, 246, 0.12)',
                    color: 'var(--accent-purple)',
                    border: '1px solid rgba(139, 92, 246, 0.3)',
                  }}
                >
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-purple)', boxShadow: '0 0 10px var(--accent-purple)' }}></span>
                  OpenRouter / OpenCode API
                </div>

                {/* Notifications Bell */}
                <div className="notification-btn" title="Notificaciones del Sistema">
                  🔔
                  <div className="notification-badge"></div>
                </div>

                {/* User Dropdown Badge */}
                <div className="user-profile-badge">
                  <div className="avatar-circle">
                    👑
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    {adminUser?.email || 'admin@mktview.ai'}
                  </div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>▼</span>
                </div>
              </div>
            </header>

            <main className="main-content">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
