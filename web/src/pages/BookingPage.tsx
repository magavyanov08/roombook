import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { updateBooking, useBooking } from '../features/bookings/api';
import { BookingForm } from '../features/bookings/BookingForm';
import { ApiError } from '../shared/api/client';
import { errorText } from '../shared/api/errors';
import { formatPeriod, localParts } from '../shared/lib/format';
import { Badge } from '../shared/ui/Badge';
import { Breadcrumbs } from '../shared/ui/Breadcrumbs';
import { Button } from '../shared/ui/Button';
import { LoadError } from '../shared/ui/LoadError';
import { Spinner } from '../shared/ui/Spinner';
import { NotFoundPage } from './NotFoundPage';

export function BookingPage() {
  const { bookingId } = useParams();
  const id = Number(bookingId);
  const valid = Number.isInteger(id) && id > 0;
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const booking = useBooking(valid ? id : null, version);

  if (!valid || booking.error?.status === 404) {
    return <NotFoundPage title="Бронь не найдена" text="Такой брони нет, или она принадлежит другому сотруднику." />;
  }

  const data = booking.data;
  const future = data ? Date.parse(data.starts_at) > now : false;
  const canChange = data?.status === 'active' && future;

  const cancel = () => {
    if (!data || !window.confirm(`Отменить бронь «${data.title}»? Аудитория освободится для других.`)) return;
    updateBooking(data.id, { status: 'cancelled' }).then(
      () => {
        setMessage({ tone: 'ok', text: 'Бронь отменена.' });
        setVersion((value) => value + 1);
      },
      (error: unknown) => {
        setMessage({ tone: 'error', text: error instanceof ApiError ? (errorText(error) ?? 'Не удалось отменить') : 'Не удалось отменить' });
      },
    );
  };

  return (
    <main className="page__main narrow" id="content">
      <title>{data ? `${data.title} — RoomBook` : 'Бронь — RoomBook'}</title>
      <Breadcrumbs items={[{ label: user?.role === 'admin' ? 'Брони' : 'Мои брони', to: '/bookings' }, { label: data?.title ?? '…' }]} />
      {booking.isLoading ? <Spinner label="Загружаем бронь…" /> : null}
      {booking.error ? <LoadError error={booking.error} onRetry={booking.reload} /> : null}
      {data ? (
        <>
          <h1>{data.title}</h1>
          {message ? (
            <p className={message.tone === 'ok' ? 'form__success' : 'form__error'} role={message.tone === 'ok' ? 'status' : 'alert'}>
              {message.text}
            </p>
          ) : null}
          <dl className="facts">
            <div>
              <dt>Аудитория</dt>
              <dd>
                <Link to={`/rooms/${String(data.room.id)}`}>{data.room.code}</Link>, корпус {data.room.building}
              </dd>
            </div>
            <div>
              <dt>Время</dt>
              <dd>{formatPeriod(data.starts_at, data.ends_at)}</dd>
            </div>
            <div>
              <dt>Кто забронировал</dt>
              <dd>{data.user.full_name}</dd>
            </div>
            <div>
              <dt>Статус</dt>
              <dd>{data.status === 'active' ? <Badge value="активна" tone="ok" /> : <Badge value="отменена" tone="muted" />}</dd>
            </div>
          </dl>
          {canChange && !editing ? (
            <p className="form__actions">
              <Button
                onClick={() => {
                  setEditing(true);
                  setMessage(null);
                }}
              >
                Перенести или переименовать
              </Button>
              <Button variant="ghost" onClick={cancel}>
                Отменить бронь
              </Button>
            </p>
          ) : null}
          {canChange && editing ? (
            <section aria-labelledby="edit-title">
              <h2 id="edit-title">Изменение брони</h2>
              <BookingForm
                initial={{
                  title: data.title,
                  date: localParts(new Date(data.starts_at)).date,
                  start: localParts(new Date(data.starts_at)).time,
                  end: localParts(new Date(data.ends_at)).time,
                }}
                submitLabel="Сохранить"
                onCancel={() => {
                  setEditing(false);
                }}
                onSubmit={async (values, period) => {
                  await updateBooking(data.id, { title: values.title, ...period });
                  setEditing(false);
                  setMessage({ tone: 'ok', text: 'Изменения сохранены.' });
                  setVersion((value) => value + 1);
                }}
              />
            </section>
          ) : null}
          {data.status === 'active' && !future ? <p>Бронь уже началась или прошла — изменить её нельзя.</p> : null}
        </>
      ) : null}
    </main>
  );
}
