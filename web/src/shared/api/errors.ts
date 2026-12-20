import { ApiError } from './client';

export interface FieldIssue {
  field: string;
  message: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export function fieldIssues(error: unknown): FieldIssue[] {
  if (!(error instanceof ApiError) || error.status !== 422 || !isRecord(error.detail)) return [];
  const details = error.detail.details;
  if (!Array.isArray(details)) return [];
  const items: unknown[] = details;
  return items.flatMap((item) => {
    if (!isRecord(item) || typeof item.field !== 'string' || typeof item.message !== 'string' || !item.field) return [];
    return [{ field: item.field, message: item.message }];
  });
}

export function errorText(error: unknown): string | null {
  if (!(error instanceof ApiError) || !isRecord(error.detail)) return null;
  return typeof error.detail.message === 'string' ? error.detail.message : null;
}
