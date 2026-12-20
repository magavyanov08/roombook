# Домашние задания недель 11–15 (итоговый проект)

| ДЗ | Задание | Где выполнено |
|---|---|---|
| 11 | (1) DDL недели 10 → модели SQLAlchemy, идентичность схем | `api/app/models/`, сверка `pg_dump -s` — `practice/schema-diff.txt` |
| | (2) репозиторий с list (фильтр, пагинация, сортировка), get, create, update, delete | `api/app/repositories/rooms.py`, `services/rooms.py` |
| 12 | security review по чек-листу из 15 пунктов | [`../security-review.md`](../security-review.md) |
| 13 | (1) конфигурация только из окружения, раздел «Запуск» в README | `api/app/config.py` (без значений по умолчанию для секретов), README |
| | (2) единый формат ошибки и клиентская функция сообщений | `core/errors.py` → `{code, message, details, request_id}`; клиент — `shared/lib/errors.ts` (`describeError`), `LoadError`, формы показывают `message` сервера |
| | (3) ≥ 10 тестов: ≥ 6 API (401, 403, 404, 422, бизнес-правило) и 2 клиентских | 56 API, 13 клиентских |
| | (4) вывод `pytest -q` и `npx vitest run` | `practice/pytest-run.txt`, `practice/vitest-run.txt` |
| 14 | Dockerfile backend и frontend (multi-stage), `.dockerignore`, compose с 4 сервисами, том, healthcheck, `.env.example`, миграции при старте, README «Развёртывание» | `api/Dockerfile`, `web/Dockerfile`, `docker-compose.yml` (`db`, `api`, `web`, `seed`, профиль `test`), README |
| | проверка «с нуля» и вывод | CI на чистом раннере: `compose up -d --build --wait`, seed, `down`/`up` с сохранением данных, размеры образов, тесты в контейнере |
| 15 | (1) code review однокурсника | однокурсник не назначен — ревью своего проекта по тому же шаблону: `practice/practice-15.md` |
| | (2) устранение замечаний | 6 из 8 исправлены, коммиты указаны в отчёте |
| | (3) сценарий на 7 минут и слайд архитектуры | `defense/demo-script.md`, `defense/architecture.png` |
| | (4) самооценка | `defense/self-assessment.md` |
