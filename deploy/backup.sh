#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
. ./.env

BACKUP_DIR="${BACKUP_DIR:-/var/backups/roombook}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$BACKUP_DIR"

file="$BACKUP_DIR/roombook-$(date +%Y%m%d-%H%M%S).dump"
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner > "$file"
echo "Резервная копия: $file ($(du -h "$file" | cut -f1))"

find "$BACKUP_DIR" -name 'roombook-*.dump' -mtime +"$KEEP_DAYS" -delete
