import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '../../shared/ui/Spinner';
import type { Role } from './AuthContext';
import { useAuth } from './useAuth';

interface RequireAuthProps {
  children: ReactNode;
  role?: Role;
}

export function RequireAuth({ children, role }: RequireAuthProps) {
  const { user, status } = useAuth();
  const location = useLocation();
  if (status === 'checking') return <Spinner label="Проверяем вход…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  if (role && user.role !== role) {
    return (
      <main className="page__main not-found" id="content">
        <title>Нет доступа — RoomBook</title>
        <p className="not-found__code" aria-hidden="true">
          403
        </p>
        <h1>Нет доступа</h1>
        <p>Этот раздел доступен только администратору.</p>
        <p>
          <Link className="button" to="/rooms">
            К списку аудиторий
          </Link>
        </p>
      </main>
    );
  }
  return children;
}
