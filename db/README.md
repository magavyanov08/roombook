# База данных RoomBook

PostgreSQL 16. Схема в приложении создаётся миграциями Alembic (`api/migrations`); `schema.sql` — проект схемы на чистом SQL (практика 10), миграции ему соответствуют.

```bash
createdb roombook_sql
psql -d roombook_sql -v ON_ERROR_STOP=1 -f db/schema.sql -f db/seed.sql
psql -d roombook_sql -f db/queries.sql
psql -d roombook_sql -f db/constraints-check.sql
```

## ER-диаграмма

```mermaid
erDiagram
    departments ||--o{ users : "сотрудники (1:N)"
    departments |o--o{ rooms : "закреплённые аудитории"
    users ||--|| profiles : "1:1"
    rooms ||--o{ room_equipment : ""
    equipment ||--o{ room_equipment : "M:N"
    rooms ||--o{ bookings : "брони"
    users ||--o{ bookings : "автор"

    departments { integer id PK
        varchar name "UNIQUE lower(name)" }
    users { bigint id PK
        varchar email "UNIQUE lower(email)"
        varchar password_hash
        varchar role "employee | admin"
        boolean is_active
        integer department_id FK }
    profiles { bigint user_id PK,FK
        varchar full_name
        varchar position
        varchar phone }
    equipment { smallint id PK
        varchar name UK }
    rooms { integer id PK
        varchar code UK "B-204"
        varchar building
        smallint floor
        smallint capacity
        integer department_id FK
        text description
        boolean is_active }
    room_equipment { integer room_id PK,FK
        smallint equipment_id PK,FK
        smallint quantity }
    bookings { bigint id PK
        integer room_id FK
        bigint user_id FK
        varchar title
        timestamptz starts_at
        timestamptz ends_at
        varchar status "active | cancelled"
        timestamptz created_at }
```

## Таблицы и связи

| Таблица | Назначение | Связи |
|---|---|---|
| `departments` | подразделения | 1:N `users`, 1:N `rooms` |
| `users` | учётная запись, роль | N:1 `departments`, 1:1 `profiles`, 1:N `bookings` |
| `profiles` | ФИО, должность, телефон; ключ — `user_id` | 1:1 `users` |
| `equipment` | справочник оборудования | M:N `rooms` |
| `rooms` | аудитория | N:1 `departments`, M:N `equipment`, 1:N `bookings` |
| `room_equipment` | что и сколько установлено; составной ключ `(room_id, equipment_id)` | связка M:N |
| `bookings` | бронь аудитории на интервал времени | N:1 `rooms`, N:1 `users` |

3NF: оборудование — связка с количеством, а не список в `rooms`; ФИО — только в `profiles`; название подразделения — только в `departments`; у брони нет копий кода аудитории или имени автора.

### `ON DELETE`

| Ключ | Поведение | Почему |
|---|---|---|
| `users.department_id` | `RESTRICT` | подразделение с сотрудниками не удаляется (API — 409) |
| `rooms.department_id` | `SET NULL` | аудитория остаётся в фонде, просто без закрепления |
| `profiles.user_id` | `CASCADE` | анкета — часть учётной записи |
| `room_equipment.room_id` | `CASCADE` | состав оборудования без аудитории не нужен |
| `room_equipment.equipment_id` | `RESTRICT` | нельзя удалить оборудование, установленное в аудиториях |
| `bookings.room_id`, `bookings.user_id` | `RESTRICT` | история броней — учётные данные |

### Ограничения (34)

7 первичных ключей (в том числе составной у `room_equipment`), 7 внешних, 4 уникальных (`rooms.code`, `lower(name)` подразделения и оборудования, `lower(email)`), 15 CHECK (формат кода аудитории, этаж, вместимость, длительность брони 15 мин – 8 ч, конец позже начала, статус, роль, e-mail, телефон…) и **ограничение исключения**:

```sql
CONSTRAINT bookings_no_overlap EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
    WHERE (status = 'active')
```

— главное бизнес-правило на уровне БД: две активные брони одной аудитории не могут пересекаться по времени. Отменённые брони в нём не участвуют. Нужен `btree_gist` (равенство по `room_id` в GiST-индексе).

Проверка (`constraints-check.sql` → `constraints-output.txt`):

| Операция | Результат |
|---|---|
| бронь, сдвинутая на 15 минут относительно существующей | `conflicting key value violates exclusion constraint "bookings_no_overlap"` |
| бронь на 10 часов | `violates check constraint "bookings_duration_range"` |
| код аудитории `аудитория 5` | `violates check constraint "rooms_code_format"` |
| удаление установленного оборудования | `violates foreign key constraint "room_equipment_equipment_id_fkey"` |
| роль `superuser` | `violates check constraint "users_role_valid"` |
| новая бронь на время отменённой | вставлена без ошибки |

## Запросы

`queries.sql` → `queries-output.txt`: главный экран — свободные аудитории с нужной вместимостью и оборудованием на интервал (1), расписание аудитории (2), мои предстоящие брони (3), загрузка аудиторий за 30 дней (4), сводка по подразделениям (5), оборудование (6), доля отмен (7), пагинация каталога (8).

## Индексы (challenge: 500 000 броней)

`bench.sql` добавляет 2000 аудиторий, 1000 сотрудников и 500 000 броней без пересечений; планы — `plans-before.txt` / `plans-after.txt`.

| Индекс | Запрос | До | После |
|---|---|---|---|
| `bookings_user_id_idx (user_id)` | мои предстоящие брони | Parallel Seq Scan по 500 тыс. строк, **35,2 мс** | Bitmap Index Scan, **3,0 мс** |
| `bookings_room_period_idx (room_id, starts_at)` | расписание аудитории на неделю | GiST-индекс ограничения `bookings_no_overlap` (235 кандидатов, фильтр по времени после), **1,15 мс** | B-tree по аудитории и началу (84 строки), **0,41 мс** |

Без отдельного индекса расписание всё равно не читает всю таблицу: планировщик берёт GiST-индекс, который PostgreSQL построил для ограничения исключения.
