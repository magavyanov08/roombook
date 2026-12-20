export function fieldA11y(name: string, error: string | undefined, hint = false) {
  const describedBy = [hint ? `${name}-hint` : '', `${name}-error`].filter(Boolean).join(' ');
  return {
    id: name,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  } as const;
}
