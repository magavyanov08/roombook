import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { BOOKINGS_PAGE_SIZE, useBookings, type BookingQuery } from '../features/bookings/api';
import { formatPeriod, pluralBookings } from '../shared/lib/format';
import { Badge } from '../shared/ui/Badge';
import { EmptyState } from '../shared/ui/EmptyState';
import { LoadError } from '../shared/ui/LoadError';
import { Pagination } from '../shared/ui/Pagination';
import { Spinner } from '../shared/ui/Spinner';

const WHEN = ['upcoming', 'past', 'all'] as const;
const WHEN_LABELS: Record<BookingQuery['when'], string> = { upcoming: 'Предстоящие', past: 'Прошедшие', all: 'Все' };

function parse(params: URLSearchParams, isAdmin: boolean): BookingQuery {
  const when = params.get('when');
  const status = params.get('status');
  const page = Number(params.get('page'));
  return {
    scope: isAdmin && params.get('scope') === 'all' ? 'all' : 'mine',
    when: WHEN.includes(when as BookingQuery['when']) ? (when as BookingQuery['when']) : 'upcoming',
    status: status === 'active' || status === 'cancelled' ? status : '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function BookingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parse(params, isAdmin), [params, isAdmin]);
  const bookings = useBookings(query, 0);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <main className="page__main" id="content">
      <title>{query.scope === 'all' ? 'Все брони — RoomBook' : 'Мои брони — RoomBook'}</title>
      <h1>{query.scope === 'all' ? 'Все брони' : 'Мои брони'}</h1>
      <form className="toolbar" aria-label="Фильтры броней" onSubmit={(event) => {
          event.preventDefault();
        }}>
        <fieldset className="segmented">
          <legend className="visually-hidden">Период</legend>
          {WHEN.map((value) => (
            <label key={value} className={query.when === value ? 'segmented__item segmented__item--on' : 'segmented__item'}>
              <input
                type="radio"
                name="when"
                value={value}
                checked={query.when === value}
                onChange={() => {
                  set('when', value === 'upcoming' ? '' : value);
                }}
              />
              {WHEN_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <p className="field field--inline">
          <label htmlFor="status">Статус</label>
          <select
            id="status"
            value={query.status}
            onChange={(event) => {
              set('status', event.target.value);
            }}
          >
            <option value="">Любой</option>
            <option value="active">Активные</option>
            <option value="cancelled">Отменённые</option>
          </select>
        </p>
        {isAdmin ? (
          <label className="check">
            <input
              type="checkbox"
              checked={query.scope === 'all'}
              onChange={(event) => {
                set('scope', event.target.checked ? 'all' : '');
              }}
            />
            Брони всех сотрудников
          </label>
        ) : null}
      </form>
      <section aria-busy={bookings.isLoading} aria-labelledby="bookings-count">
        <h2 id="bookings-count" className="results__title">
          {bookings.data ? pluralBookings(bookings.data.total) : 'Брони'}
        </h2>
        {bookings.isLoading ? <Spinner label="Загружаем брони…" /> : null}
        {bookings.error ? <LoadError error={bookings.error} onRetry={bookings.reload} /> : null}
        {bookings.data && bookings.data.items.length === 0 ? (
          <EmptyState
            title="Броней нет"
            text="Найдите свободную аудиторию и забронируйте её."
            action={
              <Link className="button" to="/rooms">
                К аудиториям
              </Link>
            }
          />
        ) : null}
        {bookings.data && bookings.data.items.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Когда</th>
                <th scope="col">Аудитория</th>
                <th scope="col">Тема</th>
                {query.scope === 'all' ? <th scope="col">Сотрудник</th> : null}
                <th scope="col">Статус</th>
              </tr>
            </thead>
            <tbody>
              {bookings.data.items.map((booking) => (
                <tr key={booking.id} className={booking.status === 'cancelled' ? 'table__row--muted' : undefined}>
                  <td>{formatPeriod(booking.starts_at, booking.ends_at)}</td>
                  <td>
                    <Link to={`/rooms/${String(booking.room.id)}`}>{booking.room.code}</Link>
                  </td>
                  <td>
                    <Link to={`/bookings/${String(booking.id)}`}>{booking.title}</Link>
                  </td>
                  {query.scope === 'all' ? <td>{booking.user.full_name}</td> : null}
                  <td>{booking.status === 'active' ? <Badge value="активна" tone="ok" /> : <Badge value="отменена" tone="muted" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {bookings.data ? (
          <Pagination
            page={query.page}
            totalPages={Math.ceil(bookings.data.total / BOOKINGS_PAGE_SIZE)}
            onChange={(page) => {
              set('page', String(page));
            }}
          />
        ) : null}
      </section>
    </main>
  );
}
