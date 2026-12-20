import { toInstant } from '../../shared/lib/format';
import type { RoomPatch, RoomQuery, RoomSort } from './types';

export const PAGE_SIZE = 12;

const SORTS: RoomSort[] = ['code', 'capacity', '-capacity', 'floor'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function positive(value: string | null, fallback: number): number {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

export function parseRoomQuery(params: URLSearchParams): RoomQuery {
  const sort = params.get('sort') ?? 'code';
  const date = params.get('date') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  return {
    q: params.get('q') ?? '',
    building: params.get('building') ?? '',
    minCapacity: positive(params.get('capacity'), 1),
    equipment: params.getAll('equipment').map(Number).filter((id) => Number.isInteger(id) && id > 0),
    date: DATE.test(date) ? date : '',
    from: TIME.test(from) ? from : '',
    to: TIME.test(to) ? to : '',
    sort: SORTS.includes(sort as RoomSort) ? (sort as RoomSort) : 'code',
    page: positive(params.get('page'), 1),
  };
}

export function roomQueryToSearch(query: RoomQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q.trim()) params.set('q', query.q.trim());
  if (query.building) params.set('building', query.building);
  if (query.minCapacity > 1) params.set('capacity', String(query.minCapacity));
  for (const id of query.equipment) params.append('equipment', String(id));
  if (query.date) params.set('date', query.date);
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.sort !== 'code') params.set('sort', query.sort);
  if (query.page > 1) params.set('page', String(query.page));
  return params;
}

export function freeWindow(query: RoomQuery): { free_from: string; free_to: string } | null {
  if (!query.date || !query.from || !query.to || query.from >= query.to) return null;
  return { free_from: toInstant(query.date, query.from), free_to: toInstant(query.date, query.to) };
}

export function windowProblem(query: RoomQuery): string | null {
  const parts = [query.date, query.from, query.to].filter(Boolean).length;
  if (parts === 0) return null;
  if (parts < 3) return 'Чтобы найти свободные аудитории, укажите дату, начало и конец.';
  if (query.from >= query.to) return 'Конец интервала должен быть позже начала.';
  return null;
}

export function applyPatch(query: RoomQuery, patch: RoomPatch): RoomQuery {
  const { toggleEquipment, ...rest } = patch;
  const next = { ...query, ...rest, page: rest.page ?? 1 };
  if (toggleEquipment) {
    const others = next.equipment.filter((id) => id !== toggleEquipment.id);
    next.equipment = toggleEquipment.on ? [...others, toggleEquipment.id].sort((a, b) => a - b) : others;
  }
  return next;
}
