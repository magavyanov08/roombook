import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { ApiError } from '../../shared/api/client';
import { errorText, fieldIssues } from '../../shared/api/errors';
import { Button } from '../../shared/ui/Button';
import { fieldA11y } from '../../shared/ui/fieldA11y';
import { FieldMessage } from '../../shared/ui/FieldMessage';
import type { Department, Equipment } from '../directory/api';
import { emptyRoom, roomSchema, type RoomFormInput, type RoomFormValues } from './schema';

interface RoomFormProps {
  initial?: RoomFormInput | undefined;
  departments: Department[];
  equipment: Equipment[];
  submitLabel: string;
  onSubmit: (values: RoomFormValues) => Promise<void>;
}

const SERVER_FIELDS: Record<string, keyof RoomFormInput> = {
  code: 'code',
  building: 'building',
  floor: 'floor',
  capacity: 'capacity',
  department_id: 'departmentId',
  description: 'description',
  equipment: 'equipment',
};

export function RoomForm({ initial = emptyRoom, departments, equipment, submitLabel, onSubmit }: RoomFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RoomFormInput, unknown, RoomFormValues>({ resolver: zodResolver(roomSchema), mode: 'onBlur', defaultValues: initial });
  const items = useFieldArray({ control, name: 'equipment' });
  const chosen = new Set(useWatch({ control, name: 'equipment' }).map((item) => item.equipmentId));
  const available = equipment.filter((item) => !chosen.has(item.id));

  const submit = async (values: RoomFormValues) => {
    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('code', { type: 'server', message: errorText(error) ?? 'Аудитория с таким кодом уже есть' }, { shouldFocus: true });
        return;
      }
      const issues = fieldIssues(error);
      for (const issue of issues) setError(SERVER_FIELDS[issue.field] ?? 'root.server', { type: 'server', message: issue.message });
      if (issues.length === 0) setError('root.server', { type: 'server', message: errorText(error) ?? 'Не удалось сохранить аудиторию.' });
    }
  };

  const err = (field: 'code' | 'building' | 'floor' | 'capacity' | 'description') => errors[field]?.message;

  return (
    <form className="form" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      {errors.root?.server ? (
        <p className="form__error" role="alert">
          {errors.root.server.message}
        </p>
      ) : null}
      <div className="form__grid">
        <p className="field">
          <label htmlFor="building">Корпус</label>
          <input type="text" {...fieldA11y('building', err('building'))} {...register('building', { deps: ['code'] })} />
          <FieldMessage id="building-error" message={err('building')} />
        </p>
        <p className="field">
          <label htmlFor="code">Код аудитории</label>
          <input type="text" placeholder="B-204" {...fieldA11y('code', err('code'), true)} {...register('code')} />
          <small className="field__hint" id="code-hint">
            Корпус, дефис и номер: A-101, LAB-12
          </small>
          <FieldMessage id="code-error" message={err('code')} />
        </p>
        <p className="field">
          <label htmlFor="floor">Этаж</label>
          <input type="number" {...fieldA11y('floor', err('floor'))} {...register('floor', { valueAsNumber: true })} />
          <FieldMessage id="floor-error" message={err('floor')} />
        </p>
        <p className="field">
          <label htmlFor="capacity">Вместимость</label>
          <input type="number" {...fieldA11y('capacity', err('capacity'))} {...register('capacity', { valueAsNumber: true })} />
          <FieldMessage id="capacity-error" message={err('capacity')} />
        </p>
      </div>
      <p className="field">
        <label htmlFor="departmentId">Закреплена за подразделением</label>
        <select
          id="departmentId"
          {...register('departmentId', { setValueAs: (value: string | number | null) => (value === '' || value === null ? null : Number(value)) })}
        >
          <option value="">Общая аудитория</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </p>
      <fieldset className="field equipment-editor">
        <legend>Оборудование</legend>
        {items.fields.length === 0 ? <p className="field__hint">Оборудование не указано</p> : null}
        <ul className="equipment-editor__list">
          {items.fields.map((field, index) => {
            const name = equipment.find((item) => item.id === field.equipmentId)?.name ?? `№${String(field.equipmentId)}`;
            const message = errors.equipment?.[index]?.quantity?.message;
            return (
              <li key={field.id} className="equipment-editor__item">
                <label htmlFor={`equipment-${String(index)}`}>{name}</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  {...fieldA11y(`equipment-${String(index)}`, message)}
                  {...register(`equipment.${index}.quantity`, { valueAsNumber: true })}
                />
                <Button
                  variant="ghost"
                  aria-label={`Убрать: ${name}`}
                  onClick={() => {
                    items.remove(index);
                  }}
                >
                  Убрать
                </Button>
                <FieldMessage id={`equipment-${String(index)}-error`} message={message} />
              </li>
            );
          })}
        </ul>
        {available.length > 0 ? (
          <p className="equipment-editor__add">
            <label htmlFor="add-equipment" className="visually-hidden">
              Добавить оборудование
            </label>
            <select
              id="add-equipment"
              value=""
              onChange={(event) => {
                if (event.target.value) items.append({ equipmentId: Number(event.target.value), quantity: 1 });
              }}
            >
              <option value="">+ добавить оборудование</option>
              {available.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </p>
        ) : null}
        <FieldMessage id="equipment-error" message={errors.equipment?.message ?? errors.equipment?.root?.message} />
      </fieldset>
      <p className="field">
        <label htmlFor="description">Описание</label>
        <textarea rows={3} {...fieldA11y('description', err('description'))} {...register('description')} />
        <FieldMessage id="description-error" message={err('description')} />
      </p>
      <p className="field">
        <label className="check">
          <input type="checkbox" {...register('isActive')} />
          Открыта для бронирования
        </label>
      </p>
      <p className="form__actions">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Сохраняем…' : submitLabel}
        </Button>
      </p>
    </form>
  );
}
