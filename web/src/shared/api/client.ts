import { getTokens, setTokens } from './tokens';

export type ApiErrorKind = 'http' | 'network' | 'parse';

export interface ErrorInfo {
  status: number;
  kind: ApiErrorKind;
  message?: string;
  requestId?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly detail: unknown;
  readonly requestId: string | null;

  constructor(message: string, status: number, kind: ApiErrorKind, detail: unknown = null, requestId: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
    this.detail = detail;
    this.requestId = requestId;
  }
}

export const API_BASE_URL = '/api/v1';

export const RETRY_DELAY_MS = 1000;

type ParamValue = string | number | boolean | undefined;
type Params = Record<string, ParamValue | readonly (string | number)[]>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  params?: Params;
  body?: unknown;
  form?: Record<string, string>;
  signal?: AbortSignal | undefined;
  retries?: number;
  auth?: boolean;
}

interface AuthHooks {
  onUnauthorized: () => void;
}

let hooks: AuthHooks = { onUnauthorized: () => undefined };
let refreshing: Promise<boolean> | null = null;

export function configureAuth(next: AuthHooks) {
  hooks = next;
}

export function buildUrl(path: string, params: Params = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) query.append(key, String(item));
    } else if (value !== undefined && value !== '' && value !== false) {
      query.set(key, String(value));
    }
  }
  const search = query.toString();
  return `${API_BASE_URL}${path}${search ? `?${search}` : ''}`;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function serverMessage(detail: unknown): string | undefined {
  if (typeof detail !== 'object' || detail === null || !('message' in detail)) return undefined;
  return typeof detail.message === 'string' ? detail.message : undefined;
}

export function toErrorInfo(error: unknown): ErrorInfo {
  if (!(error instanceof ApiError)) return { status: 0, kind: 'parse' };
  const message = serverMessage(error.detail);
  return {
    status: error.status,
    kind: error.kind,
    ...(message ? { message } : {}),
    ...(error.requestId ? { requestId: error.requestId } : {}),
  };
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

async function readJson(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new ApiError('Сервер вернул некорректный JSON', response.status, 'parse');
  }
}

function buildInit(options: RequestOptions): RequestInit {
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: string | undefined;
  if (options.form) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(options.form).toString();
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const tokens = getTokens();
  if (options.auth !== false && tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;
  return { method: options.method ?? 'GET', headers, signal: options.signal ?? null, ...(body === undefined ? {} : { body }) };
}

async function refreshTokens(): Promise<boolean> {
  const tokens = getTokens();
  if (!tokens) return false;
  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh_token: tokens.refreshToken }),
    });
    if (!response.ok) return false;
    const data = (await response.json()) as { access_token: string; refresh_token: string };
    setTokens({ accessToken: data.access_token, refreshToken: data.refresh_token });
    return true;
  } catch {
    return false;
  }
}

function refreshOnce(): Promise<boolean> {
  refreshing ??= refreshTokens().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function request(path: string, options: RequestOptions = {}, attempt = 0): Promise<unknown> {
  const method = options.method ?? 'GET';
  const retries = options.retries ?? (method === 'GET' ? 1 : 0);
  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.params), buildInit(options));
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('Нет соединения с сервером', 0, 'network');
  }

  if (response.status === 401 && options.auth !== false && getTokens() && attempt === 0) {
    if (await refreshOnce()) return request(path, options, attempt + 1);
    setTokens(null);
    hooks.onUnauthorized();
  }

  if (!response.ok) {
    if (response.status >= 500 && retries > 0) {
      await wait(RETRY_DELAY_MS, options.signal);
      return request(path, { ...options, retries: retries - 1 }, attempt);
    }
    const detail = await readJson(response).catch(() => null);
    throw new ApiError(
      `Сервер ответил кодом ${response.status}`,
      response.status,
      'http',
      detail,
      response.headers.get('X-Request-ID'),
    );
  }

  return readJson(response);
}
