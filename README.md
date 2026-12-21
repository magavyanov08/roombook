# RoomBook

Бронирование аудиторий университета: поиск свободной аудитории по вместимости, оборудованию и времени, брони без пересечений, роли сотрудника и администратора.

Итоговый проект по дисциплине «Современные веб-технологии» (WEB 3210), вариант 3 «Система бронирования аудиторий».

| | |
|---|---|
| Клиент | React 19, TypeScript strict, Vite, React Router 7, React Hook Form + Zod |
| API | FastAPI, Pydantic 2, SQLAlchemy 2, Alembic, JWT (access + refresh), bcrypt |
| База | PostgreSQL 16, ограничение исключения `EXCLUDE USING gist` против пересечения броней |
| Запуск | Docker Compose: `db`, `api`, `web` (nginx), профили `seed` и `test` |
| Проверки | ruff, pytest (53 теста, покрытие 93 %), ESLint, Vitest (13 тестов), GitHub Actions |

## Возможности

- **Гость** видит аудитории, их оборудование и расписание.
- **Сотрудник** ищет свободную аудиторию на нужный интервал, бронирует её, переносит или отменяет свои брони. Чужие брони ему недоступны: API отвечает 404.
- **Администратор** ведёт аудитории, подразделения и оборудование, видит все брони, назначает роли и блокирует пользователей.
- **Главное правило:** в одной аудитории не может быть двух активных броней, пересекающихся по времени. Сервис блокирует строку аудитории (`SELECT … FOR UPDATE`) и отвечает 409 с указанием занятого интервала. Ограничение в БД не пропустит пересечение, даже если сервис обойти.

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
