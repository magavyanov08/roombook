import { request } from '../../shared/api/client';
import { useFetch } from '../../shared/hooks/useFetch';
import { freeWindow, PAGE_SIZE, roomQueryToSearch } from './query';
import type { Page, Room, RoomPayload, RoomQuery } from './types';

export function fetchRooms(query: RoomQuery, signal?: AbortSignal, includeInactive = false): Promise<Page<Room>> {
  const window = freeWindow(query);
  return request('/rooms', {
    signal,
    auth: false,
    params: {
      q: query.q.trim(),
      building: query.building,
      min_capacity: query.minCapacity > 1 ? query.minCapacity : undefined,
      equipment: query.equipment,
      sort: query.sort,
      page: query.page,
      size: PAGE_SIZE,
      include_inactive: includeInactive,
      ...(window ?? {}),
    },
  }) as Promise<Page<Room>>;
}

export const fetchRoom = (id: number, signal?: AbortSignal) =>
  request(`/rooms/${String(id)}`, { signal, auth: false }) as Promise<Room>;

export const createRoom = (payload: RoomPayload) => request('/rooms', { method: 'POST', body: payload }) as Promise<Room>;

export const updateRoom = (id: number, payload: Partial<RoomPayload>) =>
  request(`/rooms/${String(id)}`, { method: 'PATCH', body: payload }) as Promise<Room>;

export const deleteRoom = (id: number) => request(`/rooms/${String(id)}`, { method: 'DELETE' });

export function useRooms(query: RoomQuery, includeInactive: boolean) {
  const key = `${roomQueryToSearch(query).toString()}|${String(includeInactive)}`;
  return useFetch(key, (signal) => fetchRooms(query, signal, includeInactive));
}

export function useRoom(id: number | null) {
  return useFetch(id === null ? null : `room:${String(id)}`, (signal) => fetchRoom(id ?? 0, signal));
}
