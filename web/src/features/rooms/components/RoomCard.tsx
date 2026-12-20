import { memo } from 'react';
import { Link } from 'react-router-dom';
import { pluralSeats } from '../../../shared/lib/format';
import { Badge } from '../../../shared/ui/Badge';
import type { Room } from '../types';

interface RoomCardProps {
  room: Room;
  departmentName: string | undefined;
  search: string;
}

export const RoomCard = memo(function RoomCard({ room, departmentName, search }: RoomCardProps) {
  return (
    <article className="room-card">
      <header className="room-card__header">
        <h3 className="room-card__title">
          <Link to={`/rooms/${String(room.id)}`} state={{ back: search }}>Аудитория {room.code}</Link>
        </h3>
        {room.is_active ? null : <Badge value="закрыта" tone="warn" />}
      </header>
      <p className="room-card__meta">
        Корпус {room.building}, {room.floor} этаж · {pluralSeats(room.capacity)}
      </p>
      {departmentName ? <p className="room-card__meta">{departmentName}</p> : null}
      {room.equipment.length > 0 ? (
        <ul className="tags" aria-label="Оборудование">
          {room.equipment.map((item) => (
            <li key={item.id} className="tag">
              {item.name}
              {item.quantity > 1 ? ` × ${String(item.quantity)}` : ''}
            </li>
          ))}
        </ul>
      ) : (
        <p className="room-card__meta room-card__meta--muted">Без оборудования</p>
      )}
    </article>
  );
});
