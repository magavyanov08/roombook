import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/client';
import { localParts } from '../../shared/lib/format';
import { BookingForm } from './BookingForm';

afterEach(() => {
  cleanup();
});

const tomorrow = localParts(new Date(Date.now() + 24 * 60 * 60 * 1000)).date;

describe('форма брони', () => {
  it('не отправляет бронь, если конец раньше начала, и показывает ошибку у поля', async () => {
    const onSubmit = vi.fn();
    render(<BookingForm submitLabel="Забронировать" initial={{ title: 'Семинар', date: tomorrow, start: '11:00', end: '10:00' }} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }));
    const end = screen.getByLabelText('Конец');
    expect(await screen.findByText('Окончание должно быть позже начала')).toBeTruthy();
    expect(end.getAttribute('aria-invalid')).toBe('true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('не отправляет бронь короче 15 минут и с короткой темой', async () => {
    const onSubmit = vi.fn();
    render(<BookingForm submitLabel="Забронировать" initial={{ title: 'ок', date: tomorrow, start: '10:00', end: '10:10' }} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }));
    expect(await screen.findByText('Длительность брони — от 15 минут до 8 часов')).toBeTruthy();
    expect(screen.getByText('Тема: не короче 3 символов')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('отправляет интервал в UTC и показывает сообщение сервера о занятой аудитории', async () => {
    const conflict = new ApiError('conflict', 409, 'http', {
      code: 'conflict',
      message: 'Аудитория A-102 занята в это время: «Лекция», 10:00–11:00',
      details: [],
    });
    const onSubmit = vi.fn().mockRejectedValue(conflict);
    render(<BookingForm submitLabel="Забронировать" initial={{ title: 'Семинар', date: tomorrow, start: '10:00', end: '11:30' }} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Забронировать' }));
    const alert = await screen.findByText(/A-102 занята/);
    expect(alert.getAttribute('role')).toBe('alert');
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ title: 'Семинар' }), {
      starts_at: new Date(`${tomorrow}T10:00:00+05:00`).toISOString(),
      ends_at: new Date(`${tomorrow}T11:30:00+05:00`).toISOString(),
    });
  });
});
