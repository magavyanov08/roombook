import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'ghost';

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  variant?: Variant;
  className?: string;
  children: ReactNode;
}

export function Button({ variant = 'primary', className = '', type = 'button', children, ...rest }: ButtonProps) {
  const classes = ['button', variant === 'ghost' ? 'button--ghost' : '', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
