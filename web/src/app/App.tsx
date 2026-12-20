import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../features/auth/AuthProvider';
import { ThemeProvider } from '../features/theme/ThemeProvider';
import { router } from './router';

const goToLogin = () => {
  const from = `${window.location.pathname}${window.location.search}`;
  void router.navigate('/login', { replace: true, state: { from } });
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider onSessionExpired={goToLogin}>
        <RouterProvider router={router} />
      </AuthProvider>
    </ThemeProvider>
  );
}
