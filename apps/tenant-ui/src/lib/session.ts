import type { UserRole } from '@mktviewai/shared';

const TOKEN_KEY = 'mkt_token';
const USER_KEY = 'mkt_user';
const CLIENT_KEY = 'mkt_client';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  tenantId?: string | null;
  createdAt?: string;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  } catch {
    return null;
  }
}

export function setSession(token: string, user: StoredUser, client?: unknown) {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (client) window.localStorage.setItem(CLIENT_KEY, JSON.stringify(client));
}

export function clearSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.localStorage.removeItem(CLIENT_KEY);
}