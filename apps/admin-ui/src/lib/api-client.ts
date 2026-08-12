import type { ApiResponse } from '@mktviewai/shared';
import { clearSession, getToken } from './session';

const getApiBase = (): string => {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3001/api';
  }
  return '/api';
};

export interface FetchApiOptions extends RequestInit {
  /** Do not force-redirect to /login on 401 (used by login/session checks). */
  skipAuthRedirect?: boolean;
}

export async function fetchApi<T>(path: string, options: FetchApiOptions = {}): Promise<ApiResponse<T>> {
  const apiBase = getApiBase();
  const { skipAuthRedirect, headers, ...rest } = options;
  const token = getToken();

  try {
    const res = await fetch(`${apiBase}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...rest,
    });

    if (res.status === 401 && !skipAuthRedirect) {
      clearSession();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
      return { success: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' };
    }

    if (!res.ok) {
      const text = await res.text();
      let error = `Error HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text);
        if (parsed?.error) error = parsed.error;
      } catch {
        error = text.slice(0, 200) || error;
      }
      return { success: false, error };
    }

    return (await res.json()) as ApiResponse<T>;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error de conexión con el servidor.' };
  }
}