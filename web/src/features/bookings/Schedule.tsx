import { Link } from 'react-router-dom';
import { formatDate, formatTime, localParts } from '../../shared/lib/format';
import type { Booking } from './types';

interface ScheduleProps {
  days: string[];
  bookings: Booking[];
  currentUserId: number | undefined;
  isAdmin: boolean;
}

export function Schedule({ days, bookings, currentUserId, isAdmin }: ScheduleProps) {
  const byDay = new Map<string, Booking[]>();
  for (const booking of bookings) {
    const day = localParts(new Date(booking.starts_at)).date;
    byDay.set(day, [...(byDay.get(day) ?? []), booking]);
  }
  return (
    <ol className="schedule">
      {days.map((day) => {
        const items = byDay.get(day) ?? [];
        return (
          <li key={day} className="schedule__day">
            <h3 className="schedule__date">{formatDate(`${day}T12:00:00+05:00`)}</h3>
            {items.length === 0 ? (
              <p className="schedule__free">Свободна весь день</p>
            ) : (
              <ul className="schedule__list">
                {items.map((booking) => {
                  const own = booking.user.id === currentUserId;
                  return (
                    <li key={booking.id} className={own ? 'slot slot--own' : 'slot'}>
                      <span className="slot__time">
                        {formatTime(booking.starts_at)}–{formatTime(booking.ends_at)}
                      </span>
                      {own || isAdmin ? (
                        <Link to={`/bookings/${String(booking.id)}`}>{booking.title}</Link>
                      ) : (
                        <span>{booking.title}</span>
                      )}
                      <span className="slot__who">{own ? 'ваша бронь' : booking.user.full_name}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
