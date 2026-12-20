import { useEffect, useState } from 'react';

export type Validate<T> = (value: unknown) => value is T;

function read<T>(key: string, initial: T, validate?: Validate<T>): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return initial;
    const parsed: unknown = JSON.parse(raw);
    if (validate) return validate(parsed) ? parsed : initial;
    return parsed as T;
  } catch {
    return initial;
  }
}

export function useLocalStorage<T>(key: string, initial: T, validate?: Validate<T>) {
  const [value, setValue] = useState<T>(() => read(key, initial, validate));

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
  }, [key, value]);

  return [value, setValue] as const;
}
