# RoomBook

Бронирование аудиторий университета: поиск свободной аудитории по вместимости, оборудованию и времени, брони без пересечений, роли сотрудника и администратора.

Итоговый проект по дисциплине «Современные веб-технологии» (WEB 3210), вариант 3 «Система бронирования аудиторий».

| | |
|---|---|
| Клиент | React 19, TypeScript strict, Vite, React Router 7, React Hook Form + Zod |
| API | FastAPI, Pydantic 2, SQLAlchemy 2, Alembic, JWT (access + одноразовый refresh с отзывом), bcrypt |
| База | PostgreSQL 16, ограничение исключения `EXCLUDE USING gist` против пересечения броней |
| Запуск | Docker Compose: `db`, `api`, `web` (nginx), профили `seed` и `test` |
| Проверки | ruff, pytest (56 тестов, покрытие 93 %), ESLint, Vitest (13 тестов), GitHub Actions |

## Этапы и pull request'ы

Каждый этап — отдельная ветка и PR в предыдущий этап; в `main` ничего не сливалось, чтобы каждый PR показывал только свой шаг.

| Неделя | Этап | Ветка | PR |
|---|---|---|---|
| W9 | Практика 9 и ДЗ 9: спецификация и первые эндпоинты API | `practice-9/api` | [#1](https://github.com/magavyanov08/roombook/pull/1) |
| W10 | Практика 10 и ДЗ 10: схема БД, ER-диаграмма, DDL | `practice-10/schema` | [#2](https://github.com/magavyanov08/roombook/pull/2) |
| W11 | Практика 11 и ДЗ 11: SQLAlchemy, Alembic, N+1 | `practice-11/orm` | [#3](https://github.com/magavyanov08/roombook/pull/3) |
| W12 | Практика 12 и ДЗ 12: JWT, роли, security review | `practice-12/security` | [#4](https://github.com/magavyanov08/roombook/pull/4) |
| W13 | Практика 13 и ДЗ 13: тесты API и компонентов, конфигурация | `practice-13/tests` | [#5](https://github.com/magavyanov08/roombook/pull/5) |
| W8, W13 | Клиент: React, маршруты, формы | `feature/web` | [#6](https://github.com/magavyanov08/roombook/pull/6) |
| W14 | Практика 14 и ДЗ 14: Docker Compose, CI, пять дефектов | `practice-14/docker` | [#7](https://github.com/magavyanov08/roombook/pull/7) |
| W14 | Развёртывание: Nginx, HTTPS, резервные копии (сервера пока нет) | `release/deploy` | [#8](https://github.com/magavyanov08/roombook/pull/8) |
| W15 | Практика 15 и ДЗ 15: code review, исправления, материалы защиты | `practice-15/review` | [#9](https://github.com/magavyanov08/roombook/pull/9) |

## Возможности

- **Гость** видит аудитории, их оборудование и расписание.
- **Сотрудник** ищет свободную аудиторию на нужный интервал, бронирует её, переносит или отменяет свои брони. Чужие брони ему недоступны: API отвечает 404.
- **Администратор** ведёт аудитории, подразделения и оборудование, видит все брони, назначает роли и блокирует пользователей.
- **Главное правило:** в одной аудитории не может быть двух активных броней, пересекающихся по времени. Сервис блокирует строку аудитории (`SELECT … FOR UPDATE`) и отвечает 409 с указанием занятого интервала. Ограничение в БД не пропустит пересечение, даже если сервис обойти.

## Скриншоты

| Поиск свободной аудитории | Бронь и ответ 409 |
|---|---|
| ![Поиск](docs/screens/02-rooms-free-filter.png) | ![409](docs/screens/07-booking-conflict.png) |
| **Управление (администратор)** | **Телефон, тёмная тема** |
| ![Администратор](docs/screens/16-admin.png) | ![Телефон](docs/screens/20-mobile-room-dark.png) |

Видео всего сценария — [`docs/screens/e2e-scenario.webm`](docs/screens/e2e-scenario.webm).

## Схема базы данных

```mermaid
erDiagram
    departments ||--o{ users : "сотрудники"
    departments ||--o{ rooms : "закреплённые"
    users ||--|| profiles : "профиль"
    users ||--o{ bookings : "бронирует"
    users ||--o{ refresh_tokens : "сессии"
    rooms ||--o{ bookings : "расписание"
    rooms ||--o{ room_equipment : ""
    equipment ||--o{ room_equipment : ""
```

Подробно — таблицы, ограничения и `ON DELETE` в [`db/README.md`](db/README.md). Брони одной аудитории не могут пересекаться: `EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE status = 'active'`.

## Переменные окружения

| Переменная | Где | Назначение |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `.env` | учётная запись и база PostgreSQL |
| `ROOMBOOK_SECRET_KEY` | `.env` | ключ подписи JWT, не короче 32 символов, без значения по умолчанию |
| `ROOMBOOK_CORS_ORIGINS` | `.env` | JSON-список разрешённых источников |
| `ROOMBOOK_ACCESS_TOKEN_MINUTES`, `ROOMBOOK_REFRESH_TOKEN_DAYS` | `.env`, необязательно | сроки жизни токенов: 15–30 минут и 1–7 дней |
| `WEB_BIND`, `WEB_PORT` | `.env` | адрес и порт контейнера `web`; на сервере — `127.0.0.1:8080` за внешним Nginx |
| `ROOMBOOK_DATABASE_URL` | `api/.env` | только для запуска API без Docker |
| `API_PROXY_TARGET` | `web/.env` | только для `npm run dev` |

## Запуск в Docker

Нужны Docker Engine и Compose v2.

```bash
cp .env.example .env        # задайте POSTGRES_PASSWORD и ROOMBOOK_SECRET_KEY
docker compose up -d --build --wait
```

Приложение откроется на http://localhost:8080. Миграции применяются при старте контейнера `api`.

Демонстрационные данные (18 аудиторий, 12 пользователей, 45 броней вокруг текущей даты):

```bash
docker compose --profile seed run --rm seed
```

| Роль | E-mail | Пароль |
|---|---|---|
| Администратор | `admin@roombook.local` | `RoomBook2026` |
| Сотрудник | `employee3@roombook.local` … `employee12@roombook.local` | `RoomBook2026` |

Тесты API в контейнере на отдельной временной базе (код выхода — как у pytest):

```bash
docker compose --profile test run --rm --build tests
```

Остановка: `docker compose down` — данные остаются в томе `pgdata`; `docker compose down -v` удаляет и их.

## Развёртывание

Сервер с Docker и Nginx на хосте, HTTPS от Let's Encrypt, ночные резервные копии — пошагово в [`docs/deployment.md`](docs/deployment.md). Конфигурация хостового Nginx — [`deploy/nginx/roombook.conf`](deploy/nginx/roombook.conf): редирект на HTTPS, HSTS, ограничение частоты запросов к `/auth`.

Публичный адрес: **пока не развёрнуто** — нужен сервер и домен.

## Запуск для разработки

Нужны Python 3.13, Node 22, PostgreSQL 16.

```bash
cd api
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
cp .env.example .env        # ROOMBOOK_DATABASE_URL, ROOMBOOK_SECRET_KEY, ROOMBOOK_CORS_ORIGINS
createdb roombook
.venv/bin/alembic upgrade head
psql -d roombook -f ../db/seed.sql
.venv/bin/uvicorn app.main:app --reload --port 8000
```

```bash
cd web
cp .env.example .env        # API_PROXY_TARGET=http://localhost:8000
npm ci
npm run dev                 # http://localhost:5173, /api проксируется на API
```

Swagger UI — http://localhost:8000/docs.

## Проверки

```bash
cd api && .venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pytest -q
cd web && npm run lint && npm run typecheck && npx vitest run && npm run build
```

Тесты API создают и пересоздают базу `roombook_test`; адрес сервера задаётся `ROOMBOOK_TEST_ADMIN_URL` и `ROOMBOOK_TEST_DATABASE_URL`.

## Документация

| Документ | Содержание |
|---|---|
| [`docs/api-design.md`](docs/api-design.md) | ресурсы, эндпоинты, коды ответов, формат ошибок |
| [`db/README.md`](db/README.md) | ER-диаграмма, таблицы, ограничения, индексы и планы запросов |
| [`docs/security-review.md`](docs/security-review.md) | чек-лист безопасности из 15 пунктов, атаки и права по ролям |
| [`docs/permissions.md`](docs/permissions.md) | матрица «роль × операция» из параметризованного теста |
| [`docs/docker-debug.md`](docs/docker-debug.md) | пять дефектов compose: симптом, причина, исправление |
| [`docs/deployment.md`](docs/deployment.md) | развёртывание на сервере, HTTPS, резервные копии |
| [`docs/screens/`](docs/screens) | скриншоты и видео сквозного сценария |
| [`docs/practice/`](docs/practice) | отчёты по практикам 9–15 |

## Структура

```
api/            FastAPI: routers → services → repositories → models, миграции Alembic, тесты
web/            React: app (маршруты, стили), pages, features (auth, rooms, bookings, directory), shared
db/             DDL практики 10, данные, запросы, планы EXPLAIN
deploy/         конфигурация сервера, резервное копирование, демонстрация дефектов compose
docs/           спецификация, отчёты, скриншоты
```
