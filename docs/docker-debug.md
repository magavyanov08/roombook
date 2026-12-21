# Практика 14 — диагностика пяти дефектов Docker Compose

Каждый дефект воспроизводится скриптом [`deploy/debug/defects.sh`](../deploy/debug/defects.sh): он копирует проект во временную папку, ломает одну вещь, показывает симптом командами диагностики, возвращает правильную версию и проверяет, что всё снова работает. Скрипт запускается в CI отдельной задачей «Практика 14 — пять дефектов compose». Ниже — фрагменты её журнала из прогона [50618655640](https://github.com/magavyanov08/roombook/actions/runs/50618655640/job/156191934986) от 20.12.2026, без строк загрузки слоёв.

Порядок диагностики везде один: `docker compose ps` (что запущено и в каком состоянии) → `docker compose logs <сервис>` (почему упало) → `docker compose exec` / `run` (что видит процесс внутри контейнера).

## Эталон

```
SERVICE   STATE     HEALTH
api       running   healthy
db        running   healthy
web       running   healthy
api-1  | INFO  [alembic.runtime.migration] Running upgrade  -> 0001, core tables
api-1  | INFO  [alembic.runtime.migration] Running upgrade 0001 -> 0002, bookings with overlap exclusion
api-1  | INFO  [alembic.runtime.migration] Running upgrade 0002 -> 0003, room building from code
api-1  | INFO  [alembic.runtime.migration] Running upgrade 0003 -> 0004, room schedule index
```

## Дефект 1. `localhost` вместо имени сервиса

| | |
|---|---|
| Поломка | `ROOMBOOK_DATABASE_URL=...@localhost:5432/roombook` |
| Симптом | `api` перезапускается и не становится `healthy`, `db` при этом `healthy` |
| Причина | у каждого контейнера свой сетевой стек: `localhost` внутри `api` — это сам контейнер `api`, а не `db` |
| Исправление | имя сервиса из compose: `...@db:5432/roombook` — Docker DNS сети `rbdebug_default` разрешает его в адрес контейнера БД |

```
--- docker compose ps
api       running   Up Less than a second (health: starting)
db        running   Up 15 seconds (healthy)
--- docker compose logs api
api-1  | psycopg.OperationalError: connection failed: connection to server at "127.0.0.1", port 5432 failed: Connection refused
--- env внутри контейнера
ROOMBOOK_DATABASE_URL=postgresql+psycopg://***@localhost:5432/roombook
```

## Дефект 2. API стартует раньше, чем БД готова принимать подключения

| | |
|---|---|
| Поломка | `depends_on: [db]` без условия, у `db` убран `healthcheck`, у `api` — `restart: "no"` |
| Симптом | `api` в состоянии `exited (1)` через пару секунд после старта |
| Причина | короткая форма `depends_on` ждёт только запуска контейнера, а не готовности PostgreSQL; миграции Alembic при старте получают `Connection refused` |
| Исправление | `healthcheck` с `pg_isready` у `db` и `depends_on: db: condition: service_healthy` у `api` |

```
api       exited    Exited (1) 10 seconds ago
db        running   Up 12 seconds
api-1  | sqlalchemy.exc.OperationalError: (psycopg.OperationalError) connection failed: connection to server at "172.18.0.2", port 5432 failed: Connection refused
--- после возврата healthcheck и condition: service_healthy
api       running   healthy
db        running   healthy
web       running   healthy
```

## Дефект 3. Нет тома — данные пропадают

| | |
|---|---|
| Поломка | у `db` удалён `volumes: - pgdata:/var/lib/postgresql/data` |
| Симптом | после `docker compose down` и `up` все брони исчезают |
| Причина | без тома данные лежат в слое контейнера, а `down` удаляет контейнер |
| Исправление | именованный том `pgdata`; удаляется только явным `down -v` |

```
до down: 45 броней
после down/up без тома: 0 броней
с томом pgdata после down/up: 45 броней
```

## Дефект 4. Прямая ссылка на страницу SPA даёт 404

| | |
|---|---|
| Поломка | в `web/nginx.conf` `try_files $uri $uri/ =404;` |
| Симптом | переход внутри приложения работает, а открытие `/rooms/5` по ссылке или F5 — `404` |
| Причина | файла `/rooms/5` на диске нет: маршрут существует только в React Router |
| Исправление | `try_files $uri $uri/ /index.html;` — Nginx отдаёт `index.html`, маршрутизацию делает клиент |

```
без try_files на index.html: /rooms/5 -> 404
с try_files $uri $uri/ /index.html: /rooms/5 -> 200
```

## Дефект 5. `COPY . .` до установки зависимостей

| | |
|---|---|
| Поломка | в `api/Dockerfile` сначала `COPY . .`, потом `pip install` |
| Симптом | любая правка кода пересобирает слой с зависимостями |
| Причина | слой кэша инвалидируется, если изменился любой скопированный файл; правка `main.py` ломает кэш `pip install` |
| Исправление | сначала `COPY requirements.txt` и `pip install`, затем `alembic.ini`, `migrations`, `app` |

```
неверный порядок (COPY . . перед pip install): пересборка после правки main.py — 13.2 с
верный порядок (requirements.txt, pip install, затем код): пересборка — 0.5 с
```

## Диагностический набор после исправлений

```
rbdebug-api-1   rbdebug-api          api   Up 6 seconds (healthy)        8000/tcp
rbdebug-db-1    postgres:16-alpine   db    Up About a minute (healthy)   5432/tcp
rbdebug-web-1   rbdebug-web          web   Up 39 seconds (healthy)       127.0.0.1:8080->8080/tcp
uid=10001(app) gid=10001(app) groups=10001(app)
REPOSITORY:TAG        SIZE
rbdebug-api:latest    300MB
rbdebug-web:latest    74.4MB
```

Наружу открыт только порт `web` и только на `127.0.0.1`; `api` и `db` доступны лишь во внутренней сети compose. Процесс API работает от непривилегированного пользователя `app`, в окружении видны только имена переменных (значения не выводятся).
