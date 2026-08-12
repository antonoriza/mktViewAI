'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useSessionGuard } from '../../lib/session-guard';
import { clearSession } from '../../lib/session';
import { IconGrid, IconChat, IconLogout } from '../../components/Icons';

const NAV_LABELS: Record<string, string> = {
  '/dashboard': 'Estado de mi IA',
  '/chat': 'Chat con mi IA',
};

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="logo-mark">⚡</div>
      <div className="text">Verificando sesión…</div>
    </div>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { checking, user } = useSessionGuard('CLIENT');

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  function handleLogout() {
    setMenuOpen(false);
    clearSession();
    router.replace('/login');
  }

  if (checking) return <LoadingScreen />;

  const label = NAV_LABELS[pathname ?? ''] || 'Panel';

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div>
          <div className="sidebar-logo">
            <div className="logo-mark">⚡</div>
            <div className="logo-text">
              <h1>mktViewAI</h1>
              <span>Panel del Cliente</span>
            </div>
          </div>

          <div className="nav-section-label">Principal</div>
          <nav className="nav-menu">
            <Link href="/dashboard" className={`nav-item ${pathname === '/dashboard' ? 'active' : ''}`}>
              <span className="nav-icon">
                <IconGrid size={20} />
              </span>
              Estado de mi IA
            </Link>
            <Link href="/chat" className={`nav-item ${pathname === '/chat' ? 'active' : ''}`}>
              <span className="nav-icon">
                <IconChat size={20} />
              </span>
              Chat con mi IA
            </Link>
          </nav>
        </div>
      </aside>

      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-left">
            <div className="breadcrumb">
              mktViewAI / <b>{label}</b>
            </div>
            <div className="topbar-title">{label}</div>
          </div>

          <div className="topbar-actions" ref={menuRef}>
            <button className="avatar-btn" onClick={() => setMenuOpen((o) => !o)} title="Mi cuenta">
              {user?.name ? user.name[0].toUpperCase() : 'C'}
            </button>

            {menuOpen && (
              <>
                <div className="dropdown-backdrop" />
                <div className="dropdown-menu">
                  <div className="dropdown-header">
                    <div className="name">{user?.name || 'Cliente'}</div>
                    <div className="email">{user?.email}</div>
                  </div>
                  <button className="dropdown-item danger" onClick={handleLogout}>
                    <IconLogout size={18} /> Cerrar sesión
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
