import { useNavigate, useParams } from 'react-router-dom';
import { useDirectory } from '../features/directory/api';
import { createRoom, deleteRoom, updateRoom, useRoom } from '../features/rooms/api';
import { RoomForm } from '../features/rooms/RoomForm';
import { formToPayload, roomToForm } from '../features/rooms/schema';
import { ApiError } from '../shared/api/client';
import { errorText } from '../shared/api/errors';
import { Breadcrumbs } from '../shared/ui/Breadcrumbs';
import { Button } from '../shared/ui/Button';
import { LoadError } from '../shared/ui/LoadError';
import { Spinner } from '../shared/ui/Spinner';
import { useState } from 'react';
import { NotFoundPage } from './NotFoundPage';

export function RoomFormPage() {
  const { roomId } = useParams();
  const editing = roomId !== undefined;
  const id = Number(roomId);
  const navigate = useNavigate();
  const room = useRoom(editing && Number.isInteger(id) && id > 0 ? id : null);
  const { departments, equipment } = useDirectory();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (editing && (!Number.isInteger(id) || id <= 0 || room.error?.status === 404)) return <NotFoundPage title="Аудитория не найдена" />;

  const ready = departments.data && equipment.data && (!editing || room.data);
  const title = editing ? `Аудитория ${room.data?.code ?? ''}: изменение` : 'Новая аудитория';

  return (
    <main className="page__main narrow" id="content">
      <title>{`${title} — RoomBook`}</title>
      <Breadcrumbs
        items={[
          { label: 'Аудитории', to: '/rooms' },
          ...(editing && room.data ? [{ label: room.data.code, to: `/rooms/${String(id)}` }] : []),
          { label: editing ? 'Изменение' : 'Новая' },
        ]}
      />
      <h1>{title}</h1>
      {room.error ? <LoadError error={room.error} onRetry={room.reload} /> : null}
      {departments.error ? <LoadError error={departments.error} onRetry={departments.reload} /> : null}
      {!ready && !room.error ? <Spinner label="Загружаем…" /> : null}
      {ready ? (
        <RoomForm
          initial={room.data ? roomToForm(room.data) : undefined}
          departments={departments.data ?? []}
          equipment={equipment.data ?? []}
          submitLabel={editing ? 'Сохранить' : 'Добавить аудиторию'}
          onSubmit={async (values) => {
            const saved = editing ? await updateRoom(id, formToPayload(values)) : await createRoom(formToPayload(values));
            void navigate(`/rooms/${String(saved.id)}`, { replace: true });
          }}
        />
      ) : null}
      {editing && room.data ? (
        <section className="danger-zone" aria-labelledby="danger-title">
          <h2 id="danger-title">Удаление</h2>
          <p>Удалить можно только аудиторию без броней. Аудиторию с историей лучше закрыть для бронирования.</p>
          {deleteError ? (
            <p className="form__error" role="alert">
              {deleteError}
            </p>
          ) : null}
          <Button
            variant="ghost"
            onClick={() => {
              if (!window.confirm(`Удалить аудиторию ${room.data?.code ?? ''}? Действие нельзя отменить.`)) return;
              deleteRoom(id).then(
                () => void navigate('/rooms', { replace: true }),
                (error: unknown) => {
                  setDeleteError(error instanceof ApiError ? (errorText(error) ?? 'Не удалось удалить') : 'Не удалось удалить');
                },
              );
            }}
          >
            Удалить аудиторию
          </Button>
        </section>
      ) : null}
    </main>
  );
}
