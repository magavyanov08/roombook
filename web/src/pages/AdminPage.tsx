import { useState, type SyntheticEvent } from 'react';
import { ROLE_LABELS } from '../features/auth/AuthContext';
import { useAuth } from '../features/auth/useAuth';
import { createDepartment, createEquipment, deleteDepartment, renameDepartment, useDirectory } from '../features/directory/api';
import { updateUser, useUsers } from '../features/directory/users';
import { ApiError } from '../shared/api/client';
import { errorText, fieldIssues } from '../shared/api/errors';
import { Button } from '../shared/ui/Button';
import { LoadError } from '../shared/ui/LoadError';
import { Spinner } from '../shared/ui/Spinner';

function problem(error: unknown): string {
  return fieldIssues(error)[0]?.message ?? (error instanceof ApiError ? errorText(error) : null) ?? 'Не удалось выполнить действие';
}

function NameForm({ label, id, onSave }: { label: string; id: string; onSave: (name: string) => Promise<unknown> }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError('Название: не короче 2 символов');
      return;
    }
    onSave(name.trim()).then(
      () => {
        setName('');
        setError(null);
      },
      (reason: unknown) => {
        setError(problem(reason));
      },
    );
  };
  return (
    <form className="inline-form" noValidate onSubmit={submit}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-error`}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <Button type="submit">Добавить</Button>
      <span id={`${id}-error`} className="field__error" role={error ? 'alert' : undefined}>
        {error}
      </span>
    </form>
  );
}

function RenameForm({
  id,
  initial,
  onSave,
  onCancel,
}: {
  id: string;
  initial: string;
  onSave: (name: string) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError('Название: не короче 2 символов');
      return;
    }
    onSave(name.trim()).catch((reason: unknown) => {
      setError(problem(reason));
    });
  };
  return (
    <form className="inline-form" noValidate onSubmit={submit}>
      <label htmlFor={id} className="visually-hidden">
        Новое название подразделения
      </label>
      <input
        id={id}
        value={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-error`}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <Button type="submit">Сохранить</Button>
      <Button variant="ghost" onClick={onCancel}>
        Отмена
      </Button>
      <span id={`${id}-error`} className="field__error" role={error ? 'alert' : undefined}>
        {error}
      </span>
    </form>
  );
}

export function AdminPage() {
  const { user } = useAuth();
  const [version, setVersion] = useState(0);
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const { departments, equipment } = useDirectory(version);
  const users = useUsers(q, 1, version);
  const bump = () => {
    setVersion((value) => value + 1);
  };
  const act = (action: Promise<unknown>, done: string) => {
    action.then(
      () => {
        setNotice(done);
        bump();
      },
      (error: unknown) => {
        setNotice(problem(error));
      },
    );
  };

  return (
    <main className="page__main admin" id="content">
      <title>Управление — RoomBook</title>
      <h1>Управление</h1>
      <p className="visually-hidden" role="status">
        {notice}
      </p>
      {notice ? <p className="notice">{notice}</p> : null}
      <div className="admin__columns">
        <section aria-labelledby="departments-title" className="panel">
          <h2 id="departments-title">Подразделения</h2>
          {departments.isLoading ? <Spinner label="Загружаем…" /> : null}
          {departments.error ? <LoadError error={departments.error} onRetry={departments.reload} /> : null}
          <ul className="plain-list">
            {(departments.data ?? []).map((item) =>
              editing === item.id ? (
                <li key={item.id} className="plain-list__item">
                  <RenameForm
                    id={`rename-${String(item.id)}`}
                    initial={item.name}
                    onCancel={() => {
                      setEditing(null);
                    }}
                    onSave={(name) =>
                      renameDepartment(item.id, name).then(() => {
                        setEditing(null);
                        setNotice('Подразделение переименовано');
                        bump();
                      })
                    }
                  />
                </li>
              ) : (
                <li key={item.id} className="plain-list__item">
                  <span>{item.name}</span>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditing(item.id);
                    }}
                  >
                    Переименовать
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm(`Удалить подразделение «${item.name}»?`)) act(deleteDepartment(item.id), 'Подразделение удалено');
                    }}
                  >
                    Удалить
                  </Button>
                </li>
              ),
            )}
          </ul>
          <NameForm label="Новое подразделение" id="new-department" onSave={(name) => createDepartment(name).then(bump)} />
        </section>
        <section aria-labelledby="equipment-title" className="panel">
          <h2 id="equipment-title">Оборудование</h2>
          {equipment.error ? <LoadError error={equipment.error} onRetry={equipment.reload} /> : null}
          <ul className="tags">
            {(equipment.data ?? []).map((item) => (
              <li key={item.id} className="tag">
                {item.name}
              </li>
            ))}
          </ul>
          <NameForm label="Новый вид оборудования" id="new-equipment" onSave={(name) => createEquipment(name).then(bump)} />
        </section>
      </div>
      <section aria-labelledby="users-title" className="panel">
        <h2 id="users-title">Пользователи</h2>
        <p className="field field--inline">
          <label htmlFor="user-q">Поиск</label>
          <input
            id="user-q"
            type="search"
            value={q}
            placeholder="имя или e-mail"
            onChange={(event) => {
              setQ(event.target.value);
            }}
          />
        </p>
        {users.error ? <LoadError error={users.error} onRetry={users.reload} /> : null}
        {users.data ? (
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Сотрудник</th>
                <th scope="col">E-mail</th>
                <th scope="col">Роль</th>
                <th scope="col">Доступ</th>
              </tr>
            </thead>
            <tbody>
              {users.data.items.map((item) => {
                const self = item.id === user?.id;
                return (
                  <tr key={item.id} className={item.is_active ? undefined : 'table__row--muted'}>
                    <td>
                      {item.full_name}
                      {item.position ? <span className="table__sub">{item.position}</span> : null}
                    </td>
                    <td>{item.email}</td>
                    <td>
                      <label className="visually-hidden" htmlFor={`role-${String(item.id)}`}>
                        Роль: {item.full_name}
                      </label>
                      <select
                        id={`role-${String(item.id)}`}
                        value={item.role}
                        disabled={self}
                        onChange={(event) => {
                          act(updateUser(item.id, { role: event.target.value as 'employee' | 'admin' }), `Роль изменена: ${item.full_name}`);
                        }}
                      >
                        {Object.entries(ROLE_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        disabled={self}
                        onClick={() => {
                          act(
                            updateUser(item.id, { is_active: !item.is_active }),
                            item.is_active ? `Доступ закрыт: ${item.full_name}` : `Доступ открыт: ${item.full_name}`,
                          );
                        }}
                      >
                        {item.is_active ? 'Заблокировать' : 'Разблокировать'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </section>
    </main>
  );
}
