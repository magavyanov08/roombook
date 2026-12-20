import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { registerSchema, type RegisterValues } from '../features/auth/schemas';
import { useAuth } from '../features/auth/useAuth';
import { useDirectory } from '../features/directory/api';
import { ApiError } from '../shared/api/client';
import { errorText, fieldIssues } from '../shared/api/errors';
import { Button } from '../shared/ui/Button';
import { fieldA11y } from '../shared/ui/fieldA11y';
import { FieldMessage } from '../shared/ui/FieldMessage';

const SERVER_FIELDS: Record<string, keyof RegisterValues> = {
  email: 'email',
  password: 'password',
  full_name: 'fullName',
  position: 'position',
  department_id: 'departmentId',
};

export function RegisterPage() {
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const { departments } = useDirectory();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    defaultValues: { fullName: '', position: '', departmentId: 0, email: '', password: '', confirm: '' },
  });

  const onSubmit = async (values: RegisterValues) => {
    try {
      await signUp({
        email: values.email,
        password: values.password,
        full_name: values.fullName,
        position: values.position,
        department_id: values.departmentId,
      });
      void navigate('/rooms', { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { type: 'server', message: errorText(error) ?? 'E-mail уже занят' }, { shouldFocus: true });
        return;
      }
      const issues = fieldIssues(error);
      for (const issue of issues) {
        const field = SERVER_FIELDS[issue.field];
        if (field) setError(field, { type: 'server', message: issue.message });
      }
      if (issues.length === 0) setError('root.server', { type: 'server', message: 'Не удалось зарегистрироваться. Попробуйте позже.' });
    }
  };

  const err = (field: keyof RegisterValues) => errors[field]?.message;

  return (
    <main className="page__main narrow" id="content">
      <title>Регистрация — RoomBook</title>
      <h1>Регистрация сотрудника</h1>
      <form className="form" noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
        {errors.root?.server ? (
          <p className="form__error" role="alert">
            {errors.root.server.message}
          </p>
        ) : null}
        <p className="field">
          <label htmlFor="fullName">Имя и фамилия</label>
          <input type="text" autoComplete="name" {...fieldA11y('fullName', err('fullName'))} {...register('fullName')} />
          <FieldMessage id="fullName-error" message={err('fullName')} />
        </p>
        <p className="field">
          <label htmlFor="position">Должность</label>
          <input type="text" autoComplete="organization-title" {...fieldA11y('position', err('position'))} {...register('position')} />
          <FieldMessage id="position-error" message={err('position')} />
        </p>
        <p className="field">
          <label htmlFor="departmentId">Подразделение</label>
          <select {...fieldA11y('departmentId', err('departmentId'))} {...register('departmentId', { valueAsNumber: true })}>
            <option value={0}>Выберите подразделение</option>
            {(departments.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <FieldMessage id="departmentId-error" message={err('departmentId')} />
        </p>
        <p className="field">
          <label htmlFor="email">E-mail</label>
          <input type="email" autoComplete="email" {...fieldA11y('email', err('email'))} {...register('email')} />
          <FieldMessage id="email-error" message={err('email')} />
        </p>
        <p className="field">
          <label htmlFor="password">Пароль</label>
          <input
            type="password"
            autoComplete="new-password"
            {...fieldA11y('password', err('password'), true)}
            {...register('password', { deps: ['confirm'] })}
          />
          <small className="field__hint" id="password-hint">
            Не короче 8 символов, буквы и цифры
          </small>
          <FieldMessage id="password-error" message={err('password')} />
        </p>
        <p className="field">
          <label htmlFor="confirm">Повторите пароль</label>
          <input type="password" autoComplete="new-password" {...fieldA11y('confirm', err('confirm'))} {...register('confirm')} />
          <FieldMessage id="confirm-error" message={err('confirm')} />
        </p>
        <p className="form__actions">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Создаём…' : 'Зарегистрироваться'}
          </Button>
        </p>
      </form>
      <p>
        Уже есть учётная запись? <Link to="/login">Войти</Link>
      </p>
    </main>
  );
}
