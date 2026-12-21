import { request } from '../../shared/api/client';
import { getTokens, setTokens } from '../../shared/api/tokens';
import type { RegisterInput, User } from './AuthContext';

interface TokenResponse {
  access_token: string;
  refresh_token: string;
}

export async function login(email: string, password: string): Promise<void> {
  const tokens = (await request('/auth/token', {
    method: 'POST',
    form: { username: email, password },
    auth: false,
  })) as TokenResponse;
  setTokens({ accessToken: tokens.access_token, refreshToken: tokens.refresh_token });
}

export function register(input: RegisterInput): Promise<User> {
  return request('/auth/register', { method: 'POST', body: input, auth: false }) as Promise<User>;
}

export function fetchMe(signal?: AbortSignal): Promise<User> {
  return request('/auth/me', { signal }) as Promise<User>;
}

export function forgetTokens() {
  setTokens(null);
}

export function revokeSession(): void {
  const refreshToken = getTokens()?.refreshToken;
  setTokens(null);
  if (!refreshToken) return;
  request('/auth/logout', { method: 'POST', body: { refresh_token: refreshToken }, auth: false }).catch(() => undefined);
}
