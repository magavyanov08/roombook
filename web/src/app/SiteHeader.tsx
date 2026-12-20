import { NavLink } from 'react-router-dom';
import { UserMenu } from '../features/auth/UserMenu';
import { useAuth } from '../features/auth/useAuth';
import { ThemeToggle } from '../features/theme/ThemeToggle';

export function SiteHeader() {
  const { user } = useAuth();
  return (
    <header className="site-header">
      <p className="site-header__logo">
        <NavLink to="/rooms">RoomBook</NavLink> — бронирование аудиторий
      </p>
      <nav className="site-nav" aria-label="Основная навигация">
        <ul className="site-nav__list">
          <li>
            <NavLink to="/rooms">Аудитории</NavLink>
          </li>
          {user ? (
            <li>
              <NavLink to="/bookings">{user.role === 'admin' ? 'Брони' : 'Мои брони'}</NavLink>
            </li>
          ) : null}
          {user?.role === 'admin' ? (
            <li>
              <NavLink to="/admin">Управление</NavLink>
            </li>
          ) : null}
        </ul>
      </nav>
      <UserMenu />
      <ThemeToggle />
    </header>
  );
}
