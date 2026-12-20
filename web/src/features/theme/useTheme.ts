import { use } from 'react';
import { ThemeContext, type ThemeValue } from './ThemeContext';

export function useTheme(): ThemeValue {
  const value = use(ThemeContext);
  if (!value) throw new Error('useTheme используется вне ThemeProvider');
  return value;
}
