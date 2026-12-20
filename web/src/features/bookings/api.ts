import { request } from '../../shared/api/client';
import { useFetch } from '../../shared/hooks/useFetch';
import type { Page } from '../rooms/types';
import type { Booking, BookingStatus } from './types';

export interface BookingQuery {
  scope: 'mine' | 'all';
  status: BookingStatus | '';
  when: 'upcoming' | 'past' | 'all';
  page: number;
}

export const BOOKINGS_PAGE_SIZE = 10;

export function fetchBookings(query: BookingQuery, signal?: AbortSignal): Promise<Page<Booking>> {
  const now = new Date().toISOString();
  return request('/bookings', {
    signal,
    params: {
      scope: query.scope,
      status: query.status || undefined,
      from: query.when === 'upcoming' ? now : undefined,
      to: query.when === 'past' ? now : undefined,
      order: query.when === 'past' ? 'desc' : 'asc',
      page: query.page,
      size: BOOKINGS_PAGE_SIZE,
    },
  }) as Promise<Page<Booking>>;
}

export const fetchBooking = (id: number, signal?: AbortSignal) => request(`/bookings/${String(id)}`, { signal }) as Promise<Booking>;

export function fetchSchedule(roomId: number, from: string, to: string, signal?: AbortSignal): Promise<Page<Booking>> {
  return request(`/rooms/${String(roomId)}/bookings`, { signal, auth: false, params: { from, to, size: 50 } }) as Promise<
    Page<Booking>
  >;
}

export const createBooking = (body: { room_id: number; title: string; starts_at: string; ends_at: string }) =>
  request('/bookings', { method: 'POST', body }) as Promise<Booking>;

export const updateBooking = (id: number, body: Partial<{ title: string; starts_at: string; ends_at: string; status: 'cancelled' }>) =>
  request(`/bookings/${String(id)}`, { method: 'PATCH', body }) as Promise<Booking>;

export function useBookings(query: BookingQuery, version: number) {
  const key = `${query.scope}|${query.status}|${query.when}|${String(query.page)}|${String(version)}`;
  return useFetch(key, (signal) => fetchBookings(query, signal));
}

export function useBooking(id: number | null, version: number) {
  return useFetch(id === null ? null : `booking:${String(id)}:${String(version)}`, (signal) => fetchBooking(id ?? 0, signal));
}

export function useSchedule(roomId: number, from: string, to: string, version: number) {
  return useFetch(`schedule:${String(roomId)}:${from}:${to}:${String(version)}`, (signal) => fetchSchedule(roomId, from, to, signal));
}
