export type BookingStatus = 'active' | 'cancelled';

export interface Booking {
  id: number;
  room: { id: number; code: string; building: string };
  user: { id: number; full_name: string };
  title: string;
  starts_at: string;
  ends_at: string;
  status: BookingStatus;
  created_at: string;
}
