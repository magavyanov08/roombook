import { describe, expect, it } from 'vitest';
import { emptyRoom, formToPayload, roomSchema } from './schema';

describe('схема аудитории', () => {
  it('приводит код и корпус к верхнему регистру и собирает тело запроса', () => {
    const values = roomSchema.parse({ ...emptyRoom, code: ' b-204 ', building: 'b', equipment: [{ equipmentId: 1, quantity: 2 }] });
    expect(formToPayload(values)).toMatchObject({ code: 'B-204', building: 'B', equipment: [{ equipment_id: 1, quantity: 2 }] });
  });

  it('отклоняет код другого корпуса, нулевую вместимость и повтор оборудования', () => {
    const result = roomSchema.safeParse({
      ...emptyRoom,
      code: 'A-101',
      building: 'B',
      capacity: 0,
      equipment: [
        { equipmentId: 1, quantity: 1 },
        { equipmentId: 1, quantity: 2 },
      ],
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['capacity']));
  });
});
