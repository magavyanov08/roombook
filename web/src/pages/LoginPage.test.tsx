import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthProvider';
import { LoginPage } from './LoginPage';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderLogin() {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/rooms', element: <h1>Аудитории</h1> },
    ],
    { initialEntries: ['/login'] },
  );
  render(
    <AuthProvider onSessionExpired={() => undefined}>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'req-test' } });

describe('страница входа', () => {
  it('не отправляет форму с пустыми полями и связывает ошибки с полями', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    const email = screen.getByLabelText('E-mail');
    expect(email).toHaveProperty('ariaInvalid', 'true');
    expect(email.getAttribute('aria-describedby')).toBe('email-error');
    expect(screen.getByText('Введите e-mail в формате name@example.com')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('показывает сообщение сервера при неверном пароле', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(401, { code: 'unauthorized', message: 'Неверный e-mail или пароль', details: [], request_id: 'req-test' }),
    );
    renderLogin();
    await userEvent.type(screen.getByLabelText('E-mail'), 'employee3@roombook.local');
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrong-pass1');
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    const message = await screen.findByText('Неверный e-mail или пароль');
    expect(message.getAttribute('role')).toBe('alert');
  });

  it('после успешного входа переходит к аудиториям', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (url.endsWith('/auth/token')) return Promise.resolve(json(200, { access_token: 'a', refresh_token: 'r', token_type: 'bearer' }));
      return Promise.resolve(
        json(200, { id: 3, email: 'employee3@roombook.local', role: 'employee', is_active: true, full_name: 'Данияр Ахметов', position: 'Доцент', department_id: 1 }),
      );
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText('E-mail'), 'employee3@roombook.local');
    await userEvent.type(screen.getByLabelText('Пароль'), 'RoomBook2026');
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByRole('heading', { name: 'Аудитории' })).toBeTruthy();
  });
});
