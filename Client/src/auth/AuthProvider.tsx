import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from '../api/client';
import { clearToken, loadToken, saveToken } from '../lib/authToken';
import type { AuthResponse, UserDTO } from '../types/contract';

interface AuthState {
  user: UserDTO | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  // On launch: restore token, validate it via /auth/me.
  useEffect(() => {
    (async () => {
      try {
        const token = await loadToken();
        if (token) setUser(await api.get<UserDTO>('/auth/me'));
      } catch {
        await clearToken();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // A 401 from any request clears the session.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearToken();
      setUser(null);
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      login: async (email, password) => {
        const res = await api.post<AuthResponse>('/auth/login', { email, password });
        await saveToken(res.token);
        setUser(res.user);
      },
      register: async (email, password) => {
        const res = await api.post<AuthResponse>('/auth/register', { email, password });
        await saveToken(res.token);
        setUser(res.user);
      },
      logout: async () => {
        await clearToken();
        setUser(null);
      },
    }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
