import { API_URL } from '../lib/env';
import { getVpsPassword } from '../lib/vpsPasswords';
import { getToken } from '../lib/authToken';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

// The AuthProvider registers a handler so a 401 anywhere logs the user out.
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

/**
 * `serverId`, when given, attaches the per-session `x-vps-password` header for
 * servers whose password isn't stored on the backend.
 */
async function request<T>(path: string, init?: RequestInit, serverId?: number): Promise<T> {
  const vpsPassword = serverId != null ? getVpsPassword(serverId) : undefined;
  const token = getToken();
  const res = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(vpsPassword ? { 'x-vps-password': vpsPassword } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = typeof body?.message === 'string' ? body.message : JSON.stringify(body);
    } catch {
      /* ignore */
    }
    // Session expired / invalid token → bounce to login.
    if (res.status === 401 && path !== '/auth/login' && path !== '/auth/register') {
      onUnauthorized?.();
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string, serverId?: number) => request<T>(path, undefined, serverId),
  post: <T>(path: string, body?: unknown, serverId?: number) =>
    request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }, serverId),
  put: <T>(path: string, body?: unknown, serverId?: number) =>
    request<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }, serverId),
  del: <T>(path: string, serverId?: number) => request<T>(path, { method: 'DELETE' }, serverId),
};
