'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthResponse, UserRole } from '@mktviewai/shared';
import { fetchApi } from './api-client';
import { clearSession, getToken, getStoredUser, setSession, type StoredUser } from './session';

export const TENANT_PORTAL_URL = process.env.NEXT_PUBLIC_TENANT_URL || null;

/**
 * Where an unauthenticated admin user should be sent to log in.
 * On the same domain (production) this is the single master login at the
 * root origin. When the tenant portal is a different origin (local dev with
 * separate ports) we fall back to this app's own login to avoid redirect loops.
 */
export function masterLoginUrl(): string {
  if (typeof window === 'undefined') return '/login';
  if (!TENANT_PORTAL_URL) return `${window.location.origin}/login`;
  if (!TENANT_PORTAL_URL.startsWith(window.location.origin)) return '/login';
  return `${TENANT_PORTAL_URL.replace(/\/$/, '')}/login`;
}

export async function attemptLogin(email: string, password: string): Promise<{ ok: boolean; error?: string; user?: StoredUser }> {
  const res = await fetchApi<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    skipAuthRedirect: true,
  });

  if (!res.success || !res.data) {
    return { ok: false, error: res.error || 'No se pudo iniciar sesión.' };
  }

  setSession(res.data.token, res.data.user, res.data.client ?? null);
  return { ok: true, user: res.data.user };
}

/**
 * Redirects an already-authenticated visitor away from the login page.
 * Returns true when the visitor is already logged in.
 */
export function useRedirectIfLoggedIn(portalRole: UserRole): boolean {
  const router = useRouter();
  const [alreadyLoggedIn, setAlreadyLoggedIn] = useState(false);

  useEffect(() => {
    if (!getToken()) return;
    fetchApi<AuthResponse>('/auth/me', { skipAuthRedirect: true }).then((res) => {
      if (res.success && res.data) {
        if (res.data.user.role === portalRole) {
          setSession(res.data.token, res.data.user, res.data.client ?? null);
          setAlreadyLoggedIn(true);
          router.replace('/');
        } else {
          clearSession();
        }
      } else {
        clearSession();
      }
    });
  }, [router, portalRole]);

  return alreadyLoggedIn;
}

/**
 * Guards a portal panel: validates the stored session against the API and
 * redirects to the master login when missing, expired or with the wrong role.
 */
export function useSessionGuard(portalRole: UserRole) {
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(() => getStoredUser());
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    if (!getToken()) {
      clearSession();
      window.location.href = masterLoginUrl();
      return;
    }

    fetchApi<AuthResponse>('/auth/me', { skipAuthRedirect: true }).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) {
        if (res.data.user.role !== portalRole) {
          clearSession();
          window.location.href = masterLoginUrl();
          return;
        }
        setSession(res.data.token, res.data.user, res.data.client ?? null);
        setUser(res.data.user);
        setChecking(false);
      } else {
        clearSession();
        window.location.href = masterLoginUrl();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [router, portalRole]);

  return { checking, user };
}
