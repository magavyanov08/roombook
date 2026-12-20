import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginSchema, type LoginValues } from '../features/auth/schemas';
import { useAuth } from '../features/auth/useAuth';
import { ApiError } from '../shared/api/client';
import { errorText } from '../shared/api/errors';
import { Button } from '../shared/ui/Button';
import { fieldA11y } from '../shared/ui/fieldA11y';
import { FieldMessage } from '../shared/ui/FieldMessage';

function redirectTarget(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string') {
    return state.from.startsWith('/') && !state.from.startsWith('//') ? state.from : '/rooms';
  }
  return '/rooms';
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), mode: 'onBlur', defaultValues: { email: '', password: '' } });

  const onSubmit = async (values: LoginValues) => {
    try {
      await login(values.email, values.password);
      void navigate(redirectTarget(location.state), { replace: true });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      const message =
        status === 401
          ? (errorText(error) ?? 'Неверный e-mail или пароль')
          : status === 429
            ? 'Слишком много попыток входа. Подождите минуту и попробуйте снова.'
            : 'Не удалось войти. Проверьте соединение и попробуйте ещё раз.';
      setError('root.server', { type: 'server', message });
    }
  };

  return (
    <main className="page__main narrow" id="content">
      <title>Вход — RoomBook</title>
      <h1>Вход</h1>
      <form className="form" noValidate onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
        {errors.root?.server ? (
          <p className="form__error" role="alert">
            {errors.root.server.message}
          </p>
        ) : null}
        <p className="field">
          <label htmlFor="email">E-mail</label>
          <input type="email" autoComplete="username" {...fieldA11y('email', errors.email?.message)} {...register('email')} />
          <FieldMessage id="email-error" message={errors.email?.message} />
        </p>
        <p className="field">
          <label htmlFor="password">Пароль</label>
          <input
            type="password"
            autoComplete="current-password"
            {...fieldA11y('password', errors.password?.message)}
            {...register('password')}
          />
          <FieldMessage id="password-error" message={errors.password?.message} />
        </p>
        <p className="form__actions">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Входим…' : 'Войти'}
          </Button>
        </p>
      </form>
      <p>
        Нет учётной записи? <Link to="/register">Зарегистрироваться</Link>
      </p>
    </main>
  );
}
