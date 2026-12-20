import type { ErrorInfo } from '../api/client';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { describeError } from '../lib/errors';
import { Button } from './Button';
import { ErrorBox } from './ErrorBox';

export function LoadError({ error, onRetry }: { error: ErrorInfo; onRetry?: () => void }) {
  const online = useOnlineStatus();
  return <ErrorBox message={describeError(error, online)} action={onRetry ? <Button onClick={onRetry}>Повторить</Button> : undefined} />;
}
