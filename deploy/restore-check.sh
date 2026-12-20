#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
. ./.env

dump="${1:?Укажите файл резервной копии: deploy/restore-check.sh /var/backups/roombook/roombook-….dump}"
check_db="roombook_restore_check"

docker compose exec -T db dropdb -U "$POSTGRES_USER" --if-exists "$check_db"
docker compose exec -T db createdb -U "$POSTGRES_USER" "$check_db"
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$check_db" --no-owner < "$dump"

for table in rooms bookings users equipment; do
  original=$(docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT count(*) FROM $table")
  restored=$(docker compose exec -T db psql -U "$POSTGRES_USER" -d "$check_db" -Atc "SELECT count(*) FROM $table")
  echo "$table: рабочая база $original, восстановленная $restored"
  [ "$original" = "$restored" ] || { echo "Расхождение в $table"; exit 1; }
done

docker compose exec -T db dropdb -U "$POSTGRES_USER" "$check_db"
echo "Восстановление проверено"
