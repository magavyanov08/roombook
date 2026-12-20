import { describe, expect, it } from 'vitest';
import { ApiError, toErrorInfo } from './client';
import { errorText, fieldIssues } from './errors';

const body = (code: string, message: string, details: { field: string; message: string }[] = []) => ({
  code,
  message,
  details: details.map((detail) => ({ ...detail, location: 'body' })),
  request_id: 'req-123456',
});

describe('разбор ошибок сервера', () => {
  it('раскладывает 422 по полям', () => {
    const error = new ApiError('422', 422, 'http', body('validation_error', 'Проверьте поля', [
      { field: 'isbn', message: 'Неверная контрольная цифра ISBN' },
      { field: 'year', message: 'Год издания не может быть позже 2026' },
    ]));
    expect(fieldIssues(error)).toEqual([
      { field: 'isbn', message: 'Неверная контрольная цифра ISBN' },
      { field: 'year', message: 'Год издания не может быть позже 2026' },
    ]);
  });

  it('берёт сообщение и идентификатор запроса из единого формата', () => {
    const conflict = new ApiError('409', 409, 'http', body('conflict', 'Книга с таким ISBN уже существует'), 'req-123456');
    expect(errorText(conflict)).toBe('Книга с таким ISBN уже существует');
    expect(fieldIssues(conflict)).toEqual([]);
    expect(toErrorInfo(conflict)).toEqual({
      status: 409,
      kind: 'http',
      message: 'Книга с таким ISBN уже существует',
      requestId: 'req-123456',
    });
    expect(fieldIssues(new Error('x'))).toEqual([]);
  });
});
