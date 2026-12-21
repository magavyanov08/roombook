import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, configureAuth } from '../../shared/api/client';
import { getTokens } from '../../shared/api/tokens';
import * as api from './api';
import { AuthContext, type RegisterInput, type User } from './AuthContext';

interface AuthProviderProps {
  children: ReactNode;
  onSessionExpired: () => void;
}

export function AuthProvider({ children, onSessionExpired }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<'checking' | 'ready'>(() => (getTokens() ? 'checking' : 'ready'));

  useEffect(() => {
    configureAuth({
      onUnauthorized: () => {
        setUser(null);
        onSessionExpired();
      },
    });
  }, [onSessionExpired]);

  useEffect(() => {
    if (!getTokens()) return undefined;
    const controller = new AbortController();
    api
      .fetchMe(controller.signal)
      .then(setUser, (error: unknown) => {
        if (error instanceof ApiError && error.status === 401) api.forgetTokens();
      })
      .finally(() => {
        if (!controller.signal.aborted) setStatus('ready');
      });
    return () => {
      controller.abort();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await api.login(email, password);
    const me = await api.fetchMe();
    setUser(me);
    return me;
  }, []);

  const register = useCallback(
    async (input: RegisterInput) => {
      await api.register(input);
      return login(input.email, input.password);
    },
    [login],
  );

  const logout = useCallback(() => {
    api.revokeSession();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, status, login, register, logout }), [user, status, login, register, logout]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
