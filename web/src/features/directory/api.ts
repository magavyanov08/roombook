import { request } from '../../shared/api/client';
import { useFetch } from '../../shared/hooks/useFetch';

export interface Department {
  id: number;
  name: string;
}

export interface Equipment {
  id: number;
  name: string;
}

export const fetchDepartments = (signal?: AbortSignal) => request('/departments', { signal, auth: false }) as Promise<Department[]>;

export const fetchEquipment = (signal?: AbortSignal) => request('/equipment', { signal, auth: false }) as Promise<Equipment[]>;

export const createDepartment = (name: string) => request('/departments', { method: 'POST', body: { name } }) as Promise<Department>;

export const renameDepartment = (id: number, name: string) =>
  request(`/departments/${String(id)}`, { method: 'PATCH', body: { name } }) as Promise<Department>;

export const deleteDepartment = (id: number) => request(`/departments/${String(id)}`, { method: 'DELETE' });

export const createEquipment = (name: string) => request('/equipment', { method: 'POST', body: { name } }) as Promise<Equipment>;

export function useDirectory(version = 0) {
  const departments = useFetch(`departments:${String(version)}`, fetchDepartments);
  const equipment = useFetch(`equipment:${String(version)}`, fetchEquipment);
  return { departments, equipment };
}
