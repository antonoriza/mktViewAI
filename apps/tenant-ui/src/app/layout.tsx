'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [activeUser, setActiveUser] = useState<any>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('mkt_user');
    if (storedUser) {
      try {
        setActiveUser(JSON.parse(storedUser));
      } catch (e) {}
    }
  }, []);

  if (pathname === '/login') {
    return (
      <html lang="es">
        <head>
          <title>mktViewAI — Iniciar Sesión</title>
          <meta name="description" content="Acceso a la plataforma mktViewAI" />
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
        <title>mktViewAI — Panel del Cliente</title>
        <meta name="description" content="Panel del cliente para monitoreo de servicios de IA." />
      </head>
      <body>
        <div className="app-container">
          {/* Sidebar Left Navigation */}
          <aside className="sidebar">
            <div>
              <div className="sidebar-logo">
                <div className="logo-icon">⚡</div>
                <div className="logo-text">
                  <h1>mktViewAI</h1>
                  <span>Panel del Cliente</span>
                </div>
              </div>

              <nav className="nav-menu">
                <Link href="/" className={`nav-item ${pathname === '/' ? 'active' : ''}`}>
                  📊 Resumen de mi IA
                </Link>
                <Link href="/chat" className={`nav-item ${pathname === '/chat' ? 'active' : ''}`}>
                  💬 Chat con mi IA
                </Link>
                <Link href="/settings" className={`nav-item ${pathname === '/settings' ? 'active' : ''}`}>
                  ⚙️ Configuración
                </Link>
                <Link href="/logs" className={`nav-item ${pathname === '/logs' ? 'active' : ''}`}>
                  📜 Registros de Sistema
                </Link>
              </nav>
            </div>

            {/* Bottom Profile Footer Card */}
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
                  {activeUser?.name ? activeUser.name[0].toUpperCase() : 'C'}
                </div>
                <div style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                    {activeUser?.name || 'Cliente Demo'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {activeUser?.email || 'cliente@demo.com'}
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
            {/* Top Navigation Bar */}
            <header className="top-header-bar">
              <div className="search-container">
                <span>🔍</span>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Buscar modelos, logs o comandos... (⌘K)"
                />
                <span className="search-shortcut">⌘K</span>
              </div>

              <div className="top-header-actions">
                {/* Connection Status Badge */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 14px',
                    borderRadius: '20px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    background: 'var(--accent-green-bg)',
                    color: 'var(--accent-green)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                  }}
                >
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-green)', boxShadow: '0 0 10px var(--accent-green)' }}></span>
                  IA CONECTADA 🟢
                </div>

                {/* Notifications Bell */}
                <div className="notification-btn" title="Notificaciones">
                  🔔
                  <div className="notification-badge"></div>
                </div>

                {/* User Dropdown Badge */}
                <div className="user-profile-badge">
                  <div className="avatar-circle">
                    {activeUser?.name ? activeUser.name[0].toUpperCase() : 'C'}
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    {activeUser?.name || 'Cliente'}
                  </div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>▼</span>
                </div>
              </div>
            </header>

            <main className="page-content">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
