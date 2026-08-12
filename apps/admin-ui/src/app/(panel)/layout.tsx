'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useSessionGuard } from '../../lib/session-guard';
import { clearSession } from '../../lib/session';
import { fetchApi } from '../../lib/api-client';
import {
  IconGrid,
  IconUsers,
  IconChart,
  IconBilling,
  IconServer,
  IconBell,
  IconLogout,
  IconSearch,
} from '../../components/Icons';

const NAV_LABELS: Record<string, string> = {
  '/dashboard': 'Resumen General',
  '/tenants': 'Gestión de Clientes',
  '/usage': 'Métricas de Consumo',
  '/billing': 'Estimación de Ingresos',
  '/system': 'Salud del Servidor',
};

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="logo-badge">M</div>
      <div className="text">Verificando sesión…</div>
    </div>
  );
}

interface BellStatus {
  activeTenants: number;
  totalTenants: number;
  cpu: number;
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { checking, user } = useSessionGuard('ADMIN');

  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [search, setSearch] = useState(
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('q') || '' : ''
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const [bellData, setBellData] = useState<BellStatus | null>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      const t = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(t)) setMenuOpen(false);
      if (bellRef.current && !bellRef.current.contains(t)) setBellOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    if (bellOpen) {
      fetchApi<BellStatus>('/admin/overview').then((res) => {
        if (res.success && res.data) setBellData(res.data);
      });
    }
  }, [bellOpen]);

  function updateSearch(value: string) {
    setSearch(value);
    const params = new URLSearchParams(window.location.search);
    if (value) params.set('q', value);
    else params.delete('q');
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function handleLogout() {
    setMenuOpen(false);
    clearSession();
    router.replace('/login');
  }

  if (checking) return <LoadingScreen />;

  const label = NAV_LABELS[pathname ?? ''] || 'Consola';
  const showSearch = pathname === '/tenants';

  return (
    <div className="admin-container">
      <aside className="sidebar">
        <div>
          <div className="sidebar-logo">
            <div className="logo-badge">M</div>
            <div className="logo-text">
              <h1>mktViewAI</h1>
              <span>Console Admin</span>
            </div>
          </div>

          <div className="nav-section-label">Principal</div>
          <nav className="nav-menu">
            <Link href="/dashboard" className={`nav-item ${pathname === '/dashboard' ? 'active' : ''}`}>
              <span className="nav-icon">
                <IconGrid size={20} />
              </span>
              Resumen
            </Link>
            <Link href="/tenants" className={`nav-item ${pathname === '/tenants' ? 'active' : ''}`}>
              <span className="nav-icon">
                <IconUsers size={20} />
              </span>
              Clientes
            </Link>
            <Link href="/usage" className={`nav-item ${pathname === '/usage' ? 'active' : ''}`}>
              <span className="nav-icon">
                <IconChart size={20} />
              </span>
              Consumo
            </Link>
            <Link href="/billing" className={`nav-item ${pathname === '/billing' ? 'active' : ''}`}>
              <span className="nav-icon">
                <IconBilling size={20} />
              </span>
              Ingresos
            </Link>
            <Link href="/system" className={`nav-item ${pathname === '/system' ? 'active' : ''}`}>
              <span className="nav-icon">
                <IconServer size={20} />
              </span>
              Servidor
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

          <div className="topbar-actions">
            {showSearch && (
              <div className="topbar-search">
                <IconSearch size={16} />
                <input
                  type="text"
                  placeholder="Buscar clientes…"
                  value={search}
                  onChange={(e) => updateSearch(e.target.value)}
                />
              </div>
            )}

            <div ref={bellRef} style={{ position: 'relative' }}>
              <button className="icon-btn" onClick={() => setBellOpen((o) => !o)} title="Notificaciones">
                <IconBell size={18} />
                {bellData && bellData.activeTenants > 0 && (
                  <span className="icon-badge">{bellData.activeTenants}</span>
                )}
              </button>
              {bellOpen && (
                <>
                  <div className="dropdown-backdrop" />
                  <div className="dropdown-menu">
                    <div className="dropdown-label">Estado del Sistema</div>
                    <div className="dropdown-item">
                      🟢 {bellData ? `${bellData.activeTenants} de ${bellData.totalTenants} clientes activos` : 'Cargando…'}
                    </div>
                    <div className="dropdown-item">
                      🖥️ CPU del servidor: {bellData ? `${bellData.cpu.toFixed(0)}%` : '—'}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div ref={menuRef} style={{ position: 'relative' }}>
              <button className="avatar-btn" onClick={() => setMenuOpen((o) => !o)} title="Mi cuenta">
                {user?.name ? user.name[0].toUpperCase() : 'A'}
              </button>
              {menuOpen && (
                <>
                  <div className="dropdown-backdrop" />
                  <div className="dropdown-menu">
                    <div className="dropdown-header">
                      <div className="name">{user?.name || 'Administrador'}</div>
                      <div className="email">{user?.email}</div>
                    </div>
                    <button className="dropdown-item danger" onClick={handleLogout}>
                      <IconLogout size={18} /> Cerrar sesión
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
