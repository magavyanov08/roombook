import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { isAbortError, toErrorInfo, type ErrorInfo } from '../api/client';

export interface FetchState<T> {
  data: T | null;
  isLoading: boolean;
  error: ErrorInfo | null;
  reload: () => void;
}

interface Settled<T> {
  key: string;
  data: T | null;
  error: ErrorInfo | null;
}

export function useFetch<T>(key: string | null, loader: (signal: AbortSignal) => Promise<T>): FetchState<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const load = useEffectEvent(loader);
  const requestKey = key === null ? null : `${key}#${attempt}`;

  useEffect(() => {
    if (requestKey === null) return undefined;
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        setSettled({ key: requestKey, data, error: null });
      },
      (error: unknown) => {
        if (isAbortError(error)) return;
        setSettled({ key: requestKey, data: null, error: toErrorInfo(error) });
      },
    );
    return () => {
      controller.abort();
    };
  }, [requestKey]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const current = settled !== null && settled.key === requestKey ? settled : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    isLoading: requestKey !== null && current === null,
    reload,
  };
}
