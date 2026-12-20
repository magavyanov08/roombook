import { request } from '../../shared/api/client';
import { useFetch } from '../../shared/hooks/useFetch';
import type { Role, User } from '../auth/AuthContext';
import type { Page } from '../rooms/types';

export function useUsers(q: string, page: number, version: number) {
  return useFetch(`users:${q}:${String(page)}:${String(version)}`, (signal) =>
    request('/users', { signal, params: { q, page, size: 20 } }) as Promise<Page<User>>,
  );
}

export const updateUser = (id: number, body: { role?: Role; is_active?: boolean }) =>
  request(`/users/${String(id)}`, { method: 'PATCH', body }) as Promise<User>;
