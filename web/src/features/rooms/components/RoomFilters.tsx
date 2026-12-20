import { useState } from 'react';
import type { Equipment } from '../../directory/api';
import { windowProblem } from '../query';
import type { RoomPatch, RoomQuery, RoomSort } from '../types';
import { Button } from '../../../shared/ui/Button';

interface RoomFiltersProps {
  query: RoomQuery;
  equipment: Equipment[];
  onPatch: (patch: RoomPatch) => void;
}

const BUILDINGS = ['A', 'B', 'C'];
const SORT_LABELS: Record<RoomSort, string> = {
  code: 'по коду',
  capacity: 'сначала маленькие',
  '-capacity': 'сначала большие',
  floor: 'по корпусу и этажу',
};

export function RoomFilters({ query, equipment, onPatch }: RoomFiltersProps) {
  const [text, setText] = useState(query.q);
  const [lastQ, setLastQ] = useState(query.q);
  if (query.q !== lastQ) {
    setLastQ(query.q);
    setText(query.q);
  }
  const update = (patch: RoomPatch) => {
    onPatch(patch);
  };
  const problem = windowProblem(query);

  return (
    <form
      className="filters"
      role="search"
      aria-label="Поиск аудиторий"
      onSubmit={(event) => {
        event.preventDefault();
        update({ q: text });
      }}
    >
      <p className="field">
        <label htmlFor="room-q">Код или корпус</label>
        <input
          id="room-q"
          type="search"
          value={text}
          placeholder="например, B-2"
          onChange={(event) => {
            setText(event.target.value);
          }}
          onBlur={() => {
            if (text !== query.q) update({ q: text });
          }}
        />
      </p>
      <p className="field">
        <label htmlFor="room-building">Корпус</label>
        <select
          id="room-building"
          value={query.building}
          onChange={(event) => {
            update({ building: event.target.value });
          }}
        >
          <option value="">Все корпуса</option>
          {BUILDINGS.map((building) => (
            <option key={building} value={building}>
              Корпус {building}
            </option>
          ))}
        </select>
      </p>
      <p className="field">
        <label htmlFor="room-capacity">Мест не меньше</label>
        <input
          id="room-capacity"
          type="number"
          min={1}
          max={500}
          value={query.minCapacity}
          onChange={(event) => {
            const value = Number(event.target.value);
            update({ minCapacity: Number.isInteger(value) && value > 0 ? Math.min(value, 500) : 1 });
          }}
        />
      </p>
      <p className="field">
        <label htmlFor="room-sort">Сортировка</label>
        <select
          id="room-sort"
          value={query.sort}
          onChange={(event) => {
            update({ sort: event.target.value as RoomSort });
          }}
        >
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </p>
      <fieldset className="filters__group">
        <legend>Оборудование</legend>
        {equipment.map((item) => (
          <label key={item.id} className="check">
            <input
              type="checkbox"
              checked={query.equipment.includes(item.id)}
              onChange={(event) => {
                update({ toggleEquipment: { id: item.id, on: event.target.checked } });
              }}
            />
            {item.name}
          </label>
        ))}
      </fieldset>
      <fieldset className="filters__group">
        <legend>Свободна в интервале</legend>
        <p className="filters__row">
          <label className="visually-hidden" htmlFor="room-date">
            Дата
          </label>
          <input
            id="room-date"
            type="date"
            value={query.date}
            onChange={(event) => {
              update({ date: event.target.value });
            }}
          />
          <label className="visually-hidden" htmlFor="room-from">
            С
          </label>
          <input
            id="room-from"
            type="time"
            step={900}
            value={query.from}
            onChange={(event) => {
              update({ from: event.target.value });
            }}
          />
          <span aria-hidden="true">—</span>
          <label className="visually-hidden" htmlFor="room-to">
            До
          </label>
          <input
            id="room-to"
            type="time"
            step={900}
            value={query.to}
            onChange={(event) => {
              update({ to: event.target.value });
            }}
          />
        </p>
        {problem ? (
          <p className="field__error" role="status">
            {problem}
          </p>
        ) : null}
      </fieldset>
      <p className="form__actions">
        <Button type="submit">Найти</Button>
        <Button
          variant="ghost"
          onClick={() => {
            setText('');
            onPatch({ q: '', building: '', minCapacity: 1, equipment: [], date: '', from: '', to: '', sort: 'code', page: 1 });
          }}
        >
          Сбросить
        </Button>
      </p>
    </form>
  );
}
