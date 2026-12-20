import { z } from 'zod';
import type { Room, RoomPayload } from './types';

const CODE = /^[A-ZА-ЯЁ]{1,3}-\d{2,4}[A-ZА-ЯЁ]?$/;

export const roomSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .pipe(z.string().regex(CODE, 'Код в формате «корпус-номер», например A-101 или LAB-12')),
    building: z
      .string()
      .trim()
      .min(1, 'Укажите корпус')
      .max(20, 'Корпус: не длиннее 20 символов')
      .transform((value) => value.toUpperCase()),
    floor: z.number({ error: 'Этаж — целое число' }).int('Этаж — целое число').min(-2, 'Этаж от −2 до 30').max(30, 'Этаж от −2 до 30'),
    capacity: z
      .number({ error: 'Вместимость — целое число' })
      .int('Вместимость — целое число')
      .min(1, 'Вместимость от 1 до 500')
      .max(500, 'Вместимость от 1 до 500'),
    departmentId: z.number().int().positive().nullable(),
    description: z.string().trim().max(1000, 'Описание: не длиннее 1000 символов'),
    isActive: z.boolean(),
    equipment: z.array(
      z.object({
        equipmentId: z.number().int().positive(),
        quantity: z.number({ error: 'Количество — число' }).int('Количество — целое').min(1, 'Не меньше 1').max(200, 'Не больше 200'),
      }),
    ),
  })
  .refine((values) => values.code.startsWith(`${values.building}-`), {
    error: 'Код должен начинаться с корпуса: для корпуса A — A-101',
    path: ['code'],
  })
  .refine((values) => new Set(values.equipment.map((item) => item.equipmentId)).size === values.equipment.length, {
    error: 'Оборудование не должно повторяться',
    path: ['equipment'],
  });

export type RoomFormInput = z.input<typeof roomSchema>;
export type RoomFormValues = z.output<typeof roomSchema>;

export const emptyRoom: RoomFormInput = {
  code: '',
  building: '',
  floor: 1,
  capacity: 20,
  departmentId: null,
  description: '',
  isActive: true,
  equipment: [],
};

export function roomToForm(room: Room): RoomFormInput {
  return {
    code: room.code,
    building: room.building,
    floor: room.floor,
    capacity: room.capacity,
    departmentId: room.department_id,
    description: room.description,
    isActive: room.is_active,
    equipment: room.equipment.map((item) => ({ equipmentId: item.id, quantity: item.quantity })),
  };
}

export function formToPayload(values: RoomFormValues): RoomPayload {
  return {
    code: values.code,
    building: values.building,
    floor: values.floor,
    capacity: values.capacity,
    department_id: values.departmentId,
    description: values.description,
    is_active: values.isActive,
    equipment: values.equipment.map((item) => ({ equipment_id: item.equipmentId, quantity: item.quantity })),
  };
}
