import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email('Введите e-mail в формате name@example.com'),
  password: z.string().min(1, 'Введите пароль'),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Имя: не короче 2 символов').max(120, 'Имя: не длиннее 120 символов'),
    position: z.string().trim().max(120, 'Должность: не длиннее 120 символов'),
    departmentId: z.number({ error: 'Выберите подразделение' }).int().positive('Выберите подразделение'),
    email: z.email('Введите e-mail в формате name@example.com'),
    password: z
      .string()
      .min(8, 'Пароль: не короче 8 символов')
      .max(128, 'Пароль: не длиннее 128 символов')
      .regex(/\p{L}/u, 'Пароль должен содержать буквы')
      .regex(/\d/, 'Пароль должен содержать цифры'),
    confirm: z.string(),
  })
  .refine((values) => values.password === values.confirm, { error: 'Пароли не совпадают', path: ['confirm'] });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
