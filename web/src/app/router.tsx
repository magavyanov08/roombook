import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RequireAuth } from '../features/auth/RequireAuth';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RoomsPage } from '../pages/RoomsPage';
import { Layout } from './Layout';

const loadRoomPage = async () => ({ Component: (await import('../pages/RoomPage')).RoomPage });

const loadLoginPage = async () => ({ Component: (await import('../pages/LoginPage')).LoginPage });

const loadRegisterPage = async () => ({ Component: (await import('../pages/RegisterPage')).RegisterPage });

const loadBookingsPage = async () => {
  const { BookingsPage } = await import('../pages/BookingsPage');
  return {
    Component: () => (
      <RequireAuth>
        <BookingsPage />
      </RequireAuth>
    ),
  };
};

const loadBookingPage = async () => {
  const { BookingPage } = await import('../pages/BookingPage');
  return {
    Component: () => (
      <RequireAuth>
        <BookingPage />
      </RequireAuth>
    ),
  };
};

const loadRoomFormPage = async () => {
  const { RoomFormPage } = await import('../pages/RoomFormPage');
  return {
    Component: () => (
      <RequireAuth role="admin">
        <RoomFormPage />
      </RequireAuth>
    ),
  };
};

const loadAdminPage = async () => {
  const { AdminPage } = await import('../pages/AdminPage');
  return {
    Component: () => (
      <RequireAuth role="admin">
        <AdminPage />
      </RequireAuth>
    ),
  };
};

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/rooms" replace /> },
      { path: 'rooms', element: <RoomsPage /> },
      { path: 'rooms/new', lazy: loadRoomFormPage },
      { path: 'rooms/:roomId', lazy: loadRoomPage },
      { path: 'rooms/:roomId/edit', lazy: loadRoomFormPage },
      { path: 'bookings', lazy: loadBookingsPage },
      { path: 'bookings/:bookingId', lazy: loadBookingPage },
      { path: 'admin', lazy: loadAdminPage },
      { path: 'login', lazy: loadLoginPage },
      { path: 'register', lazy: loadRegisterPage },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
