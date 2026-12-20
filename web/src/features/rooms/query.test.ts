import { describe, expect, it } from 'vitest';
import { applyPatch, freeWindow, parseRoomQuery, roomQueryToSearch, windowProblem } from './query';

describe('фильтры аудиторий в адресе', () => {
  it('разбирает и собирает адрес без потерь', () => {
    const search = 'q=B&building=B&capacity=30&equipment=1&equipment=4&date=2027-02-15&from=10:00&to=11:30&sort=-capacity&page=2';
    const query = parseRoomQuery(new URLSearchParams(search));
    expect(query.equipment).toEqual([1, 4]);
    expect(roomQueryToSearch(query).toString()).toBe(new URLSearchParams(search).toString());
  });

  it('игнорирует мусор и переводит время Алматы в UTC', () => {
    const query = parseRoomQuery(new URLSearchParams('capacity=-5&sort=drop&from=25:00&date=2027-02-15&to=11:30'));
    expect(query).toMatchObject({ minCapacity: 1, sort: 'code', from: '' });
    expect(windowProblem(query)).toBe('Чтобы найти свободные аудитории, укажите дату, начало и конец.');
    const full = { ...query, from: '10:00' };
    expect(freeWindow(full)).toEqual({ free_from: '2027-02-15T05:00:00.000Z', free_to: '2027-02-15T06:30:00.000Z' });
  });

  it('накладывает изменения поверх свежего адреса и сбрасывает страницу', () => {
    const query = parseRoomQuery(new URLSearchParams('equipment=4&page=3&date=2027-02-15'));
    const next = applyPatch(applyPatch(query, { from: '10:00' }), { toggleEquipment: { id: 1, on: true } });
    expect(next).toMatchObject({ equipment: [1, 4], from: '10:00', date: '2027-02-15', page: 1 });
    expect(applyPatch(next, { toggleEquipment: { id: 4, on: false } }).equipment).toEqual([1]);
  });
});
