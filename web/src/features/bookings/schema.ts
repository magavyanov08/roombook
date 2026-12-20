import { z } from 'zod';
import { localParts, toInstant } from '../../shared/lib/format';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const bookingSchema = z
  .object({
    title: z.string().trim().min(3, 'Тема: не короче 3 символов').max(200, 'Тема: не длиннее 200 символов'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Выберите дату'),
    start: z.string().regex(TIME, 'Время в формате ЧЧ:ММ'),
    end: z.string().regex(TIME, 'Время в формате ЧЧ:ММ'),
  })
  .superRefine((values, context) => {
    if (!TIME.test(values.start) || !TIME.test(values.end) || !values.date) return;
    const startsAt = Date.parse(toInstant(values.date, values.start));
    const endsAt = Date.parse(toInstant(values.date, values.end));
    const minutes = (endsAt - startsAt) / MINUTE;
    if (minutes <= 0) {
      context.addIssue({ code: 'custom', path: ['end'], message: 'Окончание должно быть позже начала' });
    } else if (minutes < 15 || minutes > 8 * 60) {
      context.addIssue({ code: 'custom', path: ['end'], message: 'Длительность брони — от 15 минут до 8 часов' });
    }
    const now = Date.now();
    if (startsAt < now) {
      context.addIssue({ code: 'custom', path: ['start'], message: 'Нельзя бронировать на прошедшее время' });
    } else if (startsAt > now + 90 * DAY) {
      context.addIssue({ code: 'custom', path: ['date'], message: 'Бронировать можно не дальше чем на 90 дней вперёд' });
    }
  });

export type BookingValues = z.infer<typeof bookingSchema>;

export function bookingDefaults(now = new Date()): BookingValues {
  const next = new Date(Math.ceil((now.getTime() + 30 * MINUTE) / (30 * MINUTE)) * 30 * MINUTE);
  const start = localParts(next);
  const end = localParts(new Date(next.getTime() + 90 * MINUTE));
  return { title: '', date: start.date, start: start.time, end: start.date === end.date ? end.time : '23:30' };
}

export function bookingPeriod(values: BookingValues): { starts_at: string; ends_at: string } {
  return { starts_at: toInstant(values.date, values.start), ends_at: toInstant(values.date, values.end) };
}
