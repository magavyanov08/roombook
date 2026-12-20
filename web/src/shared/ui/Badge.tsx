type Tone = 'accent' | 'muted' | 'ok' | 'busy' | 'warn';

interface BadgeProps {
  value: string | number;
  label?: string;
  tone?: Tone;
}

export function Badge({ value, label, tone = 'accent' }: BadgeProps) {
  return (
    <span className={tone === 'accent' ? 'badge' : `badge badge--${tone}`} aria-label={label}>
      {value}
    </span>
  );
}
