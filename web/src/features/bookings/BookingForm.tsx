import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { ApiError } from '../../shared/api/client';
import { errorText, fieldIssues } from '../../shared/api/errors';
import { Button } from '../../shared/ui/Button';
import { fieldA11y } from '../../shared/ui/fieldA11y';
import { FieldMessage } from '../../shared/ui/FieldMessage';
import { bookingDefaults, bookingPeriod, bookingSchema, type BookingValues } from './schema';

interface BookingFormProps {
  initial?: BookingValues;
  submitLabel: string;
  onSubmit: (values: BookingValues, period: { starts_at: string; ends_at: string }) => Promise<void>;
  onCancel?: () => void;
}

const SERVER_FIELDS: Record<string, keyof BookingValues> = { title: 'title', starts_at: 'start', ends_at: 'end', room_id: 'title' };

export function BookingForm({ initial, submitLabel, onSubmit, onCancel }: BookingFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BookingValues>({ resolver: zodResolver(bookingSchema), mode: 'onBlur', defaultValues: initial ?? bookingDefaults() });

  const submit = async (values: BookingValues) => {
    try {
      await onSubmit(values, bookingPeriod(values));
      if (!initial) reset({ ...values, title: '' });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('root.server', { type: 'conflict', message: errorText(error) ?? 'Аудитория занята в это время' });
        return;
      }
      const issues = fieldIssues(error);
      for (const issue of issues) setError(SERVER_FIELDS[issue.field] ?? 'title', { type: 'server', message: issue.message });
      if (issues.length === 0) {
        const text = errorText(error) ?? 'Не удалось сохранить бронь. Попробуйте ещё раз.';
        const id = error instanceof ApiError && error.requestId ? ` Код запроса: ${error.requestId}` : '';
        setError('root.server', { type: 'server', message: `${text}${id}` });
      }
    }
  };

  const err = (field: keyof BookingValues) => errors[field]?.message;

  return (
    <form className="form booking-form" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      {errors.root?.server ? (
        <p className="form__error" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
      <p className="field">
        <label htmlFor="title">Тема</label>
        <input type="text" placeholder="Консультация по курсовым" {...fieldA11y('title', err('title'))} {...register('title')} />
        <FieldMessage id="title-error" message={err('title')} />
      </p>
      <div className="booking-form__time">
        <p className="field">
          <label htmlFor="date">Дата</label>
          <input type="date" {...fieldA11y('date', err('date'))} {...register('date', { deps: ['start'] })} />
          <FieldMessage id="date-error" message={err('date')} />
        </p>
        <p className="field">
          <label htmlFor="start">Начало</label>
          <input type="time" step={900} {...fieldA11y('start', err('start'))} {...register('start', { deps: ['end'] })} />
          <FieldMessage id="start-error" message={err('start')} />
        </p>
        <p className="field">
          <label htmlFor="end">Конец</label>
          <input type="time" step={900} {...fieldA11y('end', err('end'), true)} {...register('end')} />
          <small className="field__hint" id="end-hint">
            От 15 минут до 8 часов, время Алматы
          </small>
          <FieldMessage id="end-error" message={err('end')} />
        </p>
      </div>
      <p className="form__actions">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Сохраняем…' : submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            Отмена
          </Button>
        ) : null}
      </p>
    </form>
  );
}
