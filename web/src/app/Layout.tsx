import { Outlet, ScrollRestoration } from 'react-router-dom';
import { SiteHeader } from './SiteHeader';

export function Layout() {
  return (
    <div className="page">
      <a className="skip-link" href="#content">
        К основному содержимому
      </a>
      <SiteHeader />
      <Outlet />
      <footer className="site-footer">
        <p>© 2026 RoomBook. Итоговый проект по дисциплине «Современные веб-технологии».</p>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
