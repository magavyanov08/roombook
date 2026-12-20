import { createContext } from 'react';

export type Role = 'employee' | 'admin';

export interface User {
  id: number;
  email: string;
  role: Role;
  is_active: boolean;
  full_name: string;
  position: string;
  department_id: number;
}

export interface RegisterInput {
  email: string;
  password: string;
  full_name: string;
  position: string;
  department_id: number;
}

export interface AuthValue {
  user: User | null;
  status: 'checking' | 'ready';
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => void;
}

export const AuthContext = createContext<AuthValue | null>(null);

export const ROLE_LABELS: Record<Role, string> = { employee: 'сотрудник', admin: 'администратор' };
