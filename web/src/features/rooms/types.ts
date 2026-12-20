export interface RoomEquipment {
  id: number;
  name: string;
  quantity: number;
}

export interface Room {
  id: number;
  code: string;
  building: string;
  floor: number;
  capacity: number;
  department_id: number | null;
  description: string;
  is_active: boolean;
  equipment: RoomEquipment[];
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export type RoomSort = 'code' | 'capacity' | '-capacity' | 'floor';

export interface RoomQuery {
  q: string;
  building: string;
  minCapacity: number;
  equipment: number[];
  date: string;
  from: string;
  to: string;
  sort: RoomSort;
  page: number;
}

export type RoomPatch = Partial<RoomQuery> & { toggleEquipment?: { id: number; on: boolean } };

export interface RoomPayload {
  code: string;
  building: string;
  floor: number;
  capacity: number;
  department_id: number | null;
  description: string;
  is_active: boolean;
  equipment: { equipment_id: number; quantity: number }[];
}
