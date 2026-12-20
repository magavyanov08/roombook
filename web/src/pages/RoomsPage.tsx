import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { useDirectory } from '../features/directory/api';
import { useRooms } from '../features/rooms/api';
import { RoomCard } from '../features/rooms/components/RoomCard';
import { RoomFilters } from '../features/rooms/components/RoomFilters';
import { applyPatch, freeWindow, PAGE_SIZE, parseRoomQuery, roomQueryToSearch } from '../features/rooms/query';
import type { RoomPatch } from '../features/rooms/types';
import { formatPeriod, pluralRooms } from '../shared/lib/format';
import { EmptyState } from '../shared/ui/EmptyState';
import { LoadError } from '../shared/ui/LoadError';
import { Pagination } from '../shared/ui/Pagination';
import { Spinner } from '../shared/ui/Spinner';

export function RoomsPage() {
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parseRoomQuery(params), [params]);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const showInactive = isAdmin && params.get('inactive') === '1';
  const rooms = useRooms(query, showInactive);
  const { departments, equipment } = useDirectory();
  const departmentNames = useMemo(() => new Map((departments.data ?? []).map((item) => [item.id, item.name])), [departments.data]);
  const window = freeWindow(query);
  const search = params.toString() ? `?${params.toString()}` : '';

  const apply = (patch: RoomPatch) => {
    setParams((previous) => {
      const next = roomQueryToSearch(applyPatch(parseRoomQuery(previous), patch));
      if (previous.get('inactive') === '1') next.set('inactive', '1');
      return next;
    });
  };

  return (
    <main className="page__main rooms" id="content">
      <title>Аудитории — RoomBook</title>
      <header className="page-header">
        <h1>Аудитории</h1>
        {isAdmin ? (
          <p className="page-header__actions">
            <label className="check">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(event) => {
                  const next = new URLSearchParams(params);
                  if (event.target.checked) next.set('inactive', '1');
                  else next.delete('inactive');
                  next.delete('page');
                  setParams(next);
                }}
              />
              Показать закрытые
            </label>
            <Link className="button" to="/rooms/new">
              Добавить аудиторию
            </Link>
          </p>
        ) : null}
      </header>
      <aside className="rooms__filters">
        <RoomFilters query={query} equipment={equipment.data ?? []} onPatch={apply} />
      </aside>
      <section className="rooms__results" aria-labelledby="rooms-results" aria-busy={rooms.isLoading}>
        <h2 id="rooms-results" className="results__title">
          {rooms.data ? `Найдено: ${pluralRooms(rooms.data.total)}` : 'Результаты'}
          {window && rooms.data ? (
            <span className="results__hint"> · свободны {formatPeriod(window.free_from, window.free_to)}</span>
          ) : null}
        </h2>
        {rooms.isLoading ? <Spinner label="Загружаем аудитории…" /> : null}
        {rooms.error ? <LoadError error={rooms.error} onRetry={rooms.reload} /> : null}
        {rooms.data && rooms.data.items.length === 0 ? (
          <EmptyState
            title="Подходящих аудиторий нет"
            text="Уменьшите вместимость, уберите часть оборудования или выберите другое время."
          />
        ) : null}
        {rooms.data && rooms.data.items.length > 0 ? (
          <ul className="room-grid">
            {rooms.data.items.map((room) => (
              <li key={room.id}>
                <RoomCard
                  room={room}
                  departmentName={room.department_id === null ? undefined : departmentNames.get(room.department_id)}
                  search={search}
                />
              </li>
            ))}
          </ul>
        ) : null}
        {rooms.data ? (
          <Pagination
            page={query.page}
            totalPages={Math.ceil(rooms.data.total / PAGE_SIZE)}
            onChange={(page) => {
              apply({ page });
            }}
          />
        ) : null}
      </section>
    </main>
  );
}
