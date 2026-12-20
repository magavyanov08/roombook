interface FieldMessageProps {
  id: string;
  message: string | undefined;
}

export function FieldMessage({ id, message }: FieldMessageProps) {
  return (
    <small className="field__error" id={id} role="alert">
      {message ?? ''}
    </small>
  );
}
