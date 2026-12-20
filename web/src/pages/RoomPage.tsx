import { useMemo, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { createBooking, useSchedule } from '../features/bookings/api';
import { BookingForm } from '../features/bookings/BookingForm';
import { Schedule } from '../features/bookings/Schedule';
import { useDirectory } from '../features/directory/api';
import { useRoom } from '../features/rooms/api';
import { localParts, pluralSeats, toInstant } from '../shared/lib/format';
import { Breadcrumbs } from '../shared/ui/Breadcrumbs';
import { Button } from '../shared/ui/Button';
import { LoadError } from '../shared/ui/LoadError';
import { Spinner } from '../shared/ui/Spinner';
import { NotFoundPage } from './NotFoundPage';

const DAY = 24 * 60 * 60 * 1000;

function weekDays(start: string): string[] {
  const base = Date.parse(`${start}T12:00:00+05:00`);
  return Array.from({ length: 7 }, (_, index) => localParts(new Date(base + index * DAY)).date);
}

function shift(day: string, days: number): string {
  return localParts(new Date(Date.parse(`${day}T12:00:00+05:00`) + days * DAY)).date;
}

function backSearch(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'back' in state && typeof state.back === 'string') {
    return state.back.startsWith('?') ? state.back : '';
  }
  return '';
}

export function RoomPage() {
  const { roomId } = useParams();
  const id = Number(roomId);
  const valid = Number.isInteger(id) && id > 0;
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const { user } = useAuth();
  const today = localParts(new Date()).date;
  const weekParam = params.get('week');
  const week = weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam) ? weekParam : today;
  const days = useMemo(() => weekDays(week), [week]);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const room = useRoom(valid ? id : null);
  const schedule = useSchedule(id, toInstant(days[0] ?? today, '00:00'), toInstant(shift(week, 7), '00:00'), version);
  const { departments } = useDirectory();

  if (!valid || room.error?.status === 404) return <NotFoundPage title="Аудитория не найдена" text="Такой аудитории нет или её удалили." />;

  const data = room.data;
  const back = backSearch(location.state);
  const department = departments.data?.find((item) => item.id === data?.department_id);

  return (
    <main className="page__main room-page" id="content">
      <title>{data ? `Аудитория ${data.code} — RoomBook` : 'Аудитория — RoomBook'}</title>
      <Breadcrumbs items={[{ label: 'Аудитории', to: `/rooms${back}` }, { label: data ? data.code : '…' }]} />
      {room.isLoading ? <Spinner label="Загружаем аудиторию…" /> : null}
      {room.error ? <LoadError error={room.error} onRetry={room.reload} /> : null}
      {data ? (
        <>
          <header className="page-header">
            <h1>Аудитория {data.code}</h1>
            {user?.role === 'admin' ? (
              <p className="page-header__actions">
                <Link className="button button--ghost" to={`/rooms/${String(data.id)}/edit`}>
                  Редактировать
                </Link>
              </p>
            ) : null}
          </header>
          <dl className="facts">
            <div>
              <dt>Корпус и этаж</dt>
              <dd>
                {data.building}, {data.floor} этаж
              </dd>
            </div>
            <div>
              <dt>Вместимость</dt>
              <dd>{pluralSeats(data.capacity)}</dd>
            </div>
            <div>
              <dt>Подразделение</dt>
              <dd>{department?.name ?? 'общая'}</dd>
            </div>
            <div>
              <dt>Оборудование</dt>
              <dd>
                {data.equipment.length > 0
                  ? data.equipment.map((item) => `${item.name}${item.quantity > 1 ? ` × ${String(item.quantity)}` : ''}`).join(', ')
                  : 'нет'}
              </dd>
            </div>
          </dl>
          {data.description ? <p className="room-page__description">{data.description}</p> : null}

          <div className="room-page__columns">
            <section aria-labelledby="schedule-title">
              <header className="section-header">
                <h2 id="schedule-title">Расписание</h2>
                <p className="section-header__nav">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setParams({ week: shift(week, -7) }, { replace: true, state: location.state as unknown });
                    }}
                  >
                    ← Неделя
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={week === today}
                    onClick={() => {
                      setParams({}, { replace: true, state: location.state as unknown });
                    }}
                  >
                    Сегодня
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setParams({ week: shift(week, 7) }, { replace: true, state: location.state as unknown });
                    }}
                  >
                    Неделя →
                  </Button>
                </p>
              </header>
              {schedule.isLoading ? <Spinner label="Загружаем расписание…" /> : null}
              {schedule.error ? <LoadError error={schedule.error} onRetry={schedule.reload} /> : null}
              {schedule.data ? (
                <Schedule days={days} bookings={schedule.data.items} currentUserId={user?.id} isAdmin={user?.role === 'admin'} />
              ) : null}
            </section>
            <section aria-labelledby="booking-title" className="room-page__booking">
              <h2 id="booking-title">Забронировать</h2>
              {notice ? (
                <p className="form__success" role="status">
                  {notice}
                </p>
              ) : null}
              {!data.is_active ? (
                <p>Аудитория закрыта для бронирования.</p>
              ) : user ? (
                <BookingForm
                  submitLabel="Забронировать"
                  onSubmit={async (values, period) => {
                    setNotice(null);
                    const booking = await createBooking({ room_id: data.id, title: values.title, ...period });
                    setNotice(`Бронь «${booking.title}» создана.`);
                    setVersion((value) => value + 1);
                    const day = localParts(new Date(booking.starts_at)).date;
                    if (!days.includes(day)) setParams({ week: day }, { replace: true, state: location.state as unknown });
                  }}
                />
              ) : (
                <p>
                  <Link to="/login" state={{ from: `/rooms/${String(data.id)}` }}>
                    Войдите
                  </Link>
                  , чтобы забронировать аудиторию.
                </p>
              )}
            </section>
          </div>
        </>
      ) : null}
    </main>
  );
}
