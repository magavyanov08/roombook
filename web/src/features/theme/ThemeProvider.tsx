import { useEffect, useMemo, type ReactNode } from 'react';
import { useLocalStorage } from '../../shared/hooks/useLocalStorage';
import { ThemeContext, type Theme } from './ThemeContext';

const systemTheme = (): Theme => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useLocalStorage<Theme>('roombook-theme', systemTheme(), isTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const value = useMemo(
    () => ({
      theme,
      toggle: () => {
        setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
      },
    }),
    [theme, setTheme],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
