const pluralRules = new Intl.PluralRules('ru');
const numberFormat = new Intl.NumberFormat('ru-RU');

export const TIME_ZONE = 'Asia/Almaty';

type Forms = Record<Intl.LDMLPluralRule, string>;

const ROOM_FORMS: Forms = { zero: 'аудиторий', one: 'аудитория', two: 'аудитории', few: 'аудитории', many: 'аудиторий', other: 'аудитории' };
const BOOKING_FORMS: Forms = { zero: 'броней', one: 'бронь', two: 'брони', few: 'брони', many: 'броней', other: 'брони' };
const SEAT_FORMS: Forms = { zero: 'мест', one: 'место', two: 'места', few: 'места', many: 'мест', other: 'места' };

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

function plural(count: number, forms: Forms): string {
  return `${formatNumber(count)} ${forms[pluralRules.select(count)]}`;
}

export const pluralRooms = (count: number) => plural(count, ROOM_FORMS);
export const pluralBookings = (count: number) => plural(count, BOOKING_FORMS);
export const pluralSeats = (count: number) => plural(count, SEAT_FORMS);

const dateFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'long' });
const timeFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

export function formatPeriod(startsAt: string, endsAt: string): string {
  return `${formatDate(startsAt)}, ${formatTime(startsAt)}–${formatTime(endsAt)}`;
}

export function localParts(date: Date): { date: string; time: string } {
  const parts = Object.fromEntries(partsFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function toInstant(date: string, time: string): string {
  return new Date(`${date}T${time}:00+05:00`).toISOString();
}
