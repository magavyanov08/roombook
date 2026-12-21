import type { ErrorInfo } from '../api/client';

export interface ErrorMessage {
  title: string;
  text: string;
  requestId?: string;
}

function base(error: ErrorInfo, online: boolean): ErrorMessage {
  if (error.kind === 'network' || !online) {
    return { title: 'Нет соединения с сервером', text: 'Проверьте подключение к интернету или попробуйте позже.' };
  }
  if (error.status === 404) return { title: 'Не найдено', text: error.message ?? 'Запрошенная запись не существует или была удалена.' };
  if (error.status === 401) return { title: 'Требуется вход', text: error.message ?? 'Войдите, чтобы продолжить.' };
  if (error.status === 403) return { title: 'Нет доступа', text: error.message ?? 'Недостаточно прав для этого действия.' };
  if (error.status === 429) return { title: 'Слишком много попыток', text: 'Подождите минуту и попробуйте снова.' };
  if (error.status >= 500) {
    return { title: 'Сервер недоступен', text: error.message ?? `Сервер ответил ошибкой ${error.status}. Мы уже повторили запрос один раз.` };
  }
  if (error.status >= 400) return { title: 'Запрос отклонён', text: error.message ?? `Сервер отклонил запрос (код ${error.status}).` };
  return { title: 'Что-то пошло не так', text: 'Сервер вернул неожиданный ответ.' };
}

export function describeError(error: ErrorInfo, online: boolean): ErrorMessage {
  const message = base(error, online);
  return error.requestId ? { ...message, requestId: error.requestId } : message;
}
