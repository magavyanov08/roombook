export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

const KEY = 'roombook:tokens';

function isTokens(value: unknown): value is Tokens {
  return (
    typeof value === 'object' &&
    value !== null &&
    'accessToken' in value &&
    'refreshToken' in value &&
    typeof value.accessToken === 'string' &&
    typeof value.refreshToken === 'string'
  );
}

let current: Tokens | null = (() => {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    return isTokens(parsed) ? parsed : null;
  } catch {
    return null;
  }
})();

export function getTokens(): Tokens | null {
  return current;
}

export function setTokens(tokens: Tokens | null) {
  current = tokens;
  try {
    if (tokens) window.localStorage.setItem(KEY, JSON.stringify(tokens));
    else window.localStorage.removeItem(KEY);
  } catch {
    current = tokens;
  }
}
