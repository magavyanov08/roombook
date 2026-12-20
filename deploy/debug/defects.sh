#!/usr/bin/env bash
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d)"
cp -r "$ROOT/api" "$ROOT/web" "$ROOT/db" "$ROOT/docker-compose.yml" "$ROOT/.env" "$WORK/"
cd "$WORK"
export COMPOSE_PROJECT_NAME=rbdebug

section() { printf '\n========== %s ==========\n' "$1"; }
reset_stack() { docker compose down -v --remove-orphans >/dev/null 2>&1; }
http_code() { python3 -c "import sys,urllib.request,urllib.error
try: print(urllib.request.urlopen(sys.argv[1], timeout=5).status)
except urllib.error.HTTPError as e: print(e.code)
except Exception as e: print(type(e).__name__)" "$1"; }

section "Эталон: фазы запуска"
docker compose build --progress=plain 2>&1 | grep -E "^#[0-9]+ \[(api|web) [^]]*\]|FINISHED|exporting to image" | head -40
docker compose up -d --wait --wait-timeout 180
docker compose ps --format 'table {{.Service}}\t{{.State}}\t{{.Health}}'
docker compose logs api --no-color | grep -E "alembic|Uvicorn running|Application startup" | head -6

section "Дефект 1: localhost вместо имени сервиса"
cp docker-compose.yml compose.good.yml
sed -i 's#@db:5432/#@localhost:5432/#' docker-compose.yml
reset_stack
docker compose up -d db >/dev/null 2>&1
docker compose up -d --no-deps api >/dev/null 2>&1
sleep 15
echo "--- docker compose ps"
docker compose ps -a --format 'table {{.Service}}\t{{.State}}\t{{.Status}}'
echo "--- docker compose logs api (последние строки)"
docker compose logs api --no-color | grep -E "OperationalError|Connection refused|connection failed" | head -3
echo "--- env внутри контейнера"
docker compose run --rm --no-deps --entrypoint sh api -c 'env | grep ROOMBOOK_DATABASE_URL | sed "s#//[^@]*@#//***@#"'
cp compose.good.yml docker-compose.yml

section "Дефект 2: API стартует раньше БД"
python3 - <<'PY'
import re
s = open("docker-compose.yml").read()
s = s.replace("    depends_on:\n      db:\n        condition: service_healthy\n", "    depends_on:\n      - db\n", 1)
s = re.sub(r"    healthcheck:\n      test: \[\"CMD-SHELL\", \"pg_isready[^\n]*\n(      [^\n]*\n){3}", "", s, count=1)
s = s.replace("    restart: unless-stopped\n    environment:\n      ROOMBOOK_DATABASE_URL", "    restart: \"no\"\n    environment:\n      ROOMBOOK_DATABASE_URL", 1)
open("docker-compose.yml", "w").write(s)
PY
reset_stack
docker compose up -d api >/dev/null 2>&1
sleep 12
docker compose ps -a --format 'table {{.Service}}\t{{.State}}\t{{.Status}}'
docker compose logs api --no-color | grep -E "OperationalError|the database system is starting up|Connection refused" | head -3
cp compose.good.yml docker-compose.yml
reset_stack
docker compose up -d --wait --wait-timeout 180 >/dev/null 2>&1
echo "--- после возврата healthcheck и condition: service_healthy"
docker compose ps --format 'table {{.Service}}\t{{.State}}\t{{.Health}}'

section "Дефект 3: нет тома — данные пропадают"
python3 - <<'PY'
s = open("docker-compose.yml").read()
s = s.replace("    volumes:\n      - pgdata:/var/lib/postgresql/data\n", "", 1)
open("docker-compose.yml", "w").write(s)
PY
reset_stack
docker compose up -d --wait --wait-timeout 180 >/dev/null 2>&1
docker compose --profile seed run --rm seed >/dev/null 2>&1
echo "до down: $(docker compose exec -T db psql -U roombook -d roombook -tAc 'select count(*) from bookings') броней"
docker compose down >/dev/null 2>&1
docker compose up -d --wait --wait-timeout 180 >/dev/null 2>&1
echo "после down/up без тома: $(docker compose exec -T db psql -U roombook -d roombook -tAc 'select count(*) from bookings') броней"
cp compose.good.yml docker-compose.yml
reset_stack
docker compose up -d --wait --wait-timeout 180 >/dev/null 2>&1
docker compose --profile seed run --rm seed >/dev/null 2>&1
docker compose down >/dev/null 2>&1
docker compose up -d --wait --wait-timeout 180 >/dev/null 2>&1
echo "с томом pgdata после down/up: $(docker compose exec -T db psql -U roombook -d roombook -tAc 'select count(*) from bookings') броней"

section "Дефект 4: прямая ссылка на страницу SPA даёт 404"
cp web/nginx.conf nginx.good.conf
sed -i 's#        try_files $uri $uri/ /index.html;#        try_files $uri $uri/ =404;#' web/nginx.conf
docker compose up -d --build --wait --wait-timeout 180 web >/dev/null 2>&1
echo "без try_files на index.html: /rooms/5 -> $(http_code http://localhost:8080/rooms/5)"
cp nginx.good.conf web/nginx.conf
docker compose up -d --build --wait --wait-timeout 180 web >/dev/null 2>&1
echo "с try_files \$uri \$uri/ /index.html: /rooms/5 -> $(http_code http://localhost:8080/rooms/5)"

section "Дефект 5: COPY всего проекта до установки зависимостей"
cp api/Dockerfile Dockerfile.good
python3 - <<'PY'
s = open("api/Dockerfile").read()
s = s.replace("COPY requirements.txt ./\nRUN pip install --no-cache-dir -r requirements.txt\n\nCOPY alembic.ini ./\nCOPY migrations ./migrations\nCOPY app ./app\nCOPY docker-entrypoint.sh ./\n",
              "COPY . .\nRUN pip install --no-cache-dir -r requirements.txt\n", 1)
open("api/Dockerfile", "w").write(s)
PY
measure() {
  docker compose build api >/dev/null 2>&1
  echo "# правка одной строки" >> api/app/main.py
  local start=$(date +%s.%N)
  docker compose build api >/dev/null 2>&1
  local end=$(date +%s.%N)
  sed -i '$ d' api/app/main.py
  python3 -c "print(f'{float($end) - float($start):.1f} с')"
}
echo "неверный порядок (COPY . . перед pip install): пересборка после правки main.py — $(measure)"
cp Dockerfile.good api/Dockerfile
echo "верный порядок (requirements.txt, pip install, затем код): пересборка — $(measure)"

section "Диагностический набор"
docker compose up -d --wait --wait-timeout 180 >/dev/null 2>&1
docker compose ps
docker compose exec -T api sh -c 'id; env | grep ROOMBOOK_ | cut -d= -f1'
docker compose exec -T db psql -U roombook -d roombook -c '\dt'
docker images --format 'table {{.Repository}}:{{.Tag}}\t{{.Size}}' | grep -E "rbdebug|REPOSITORY"
docker system df

reset_stack
rm -rf "$WORK"
