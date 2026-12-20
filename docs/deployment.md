# Runbook: развёртывание RoomBook

Схема: интернет → **Nginx на сервере** (80/443, сертификат Let's Encrypt) → `127.0.0.1:8080` → контейнер `web` (Nginx со статикой) → `api:8000` → `db:5432`. Наружу открыты только 22, 80 и 443; порты API и БД не публикуются.

## 1. Подготовка сервера (Ubuntu 24.04, один раз)

```bash
# на своей машине: ключ и вход по ключу
ssh-keygen -t ed25519 -C "roombook-deploy"
ssh-copy-id -i ~/.ssh/id_ed25519.pub deploy@SERVER_IP

# на сервере
sudo apt update && sudo apt -y upgrade
sudo apt -y install nginx certbot python3-certbot-nginx git ufw

# вход только по ключу, root по паролю запрещён
sudo sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/; s/^#\?PermitRootLogin .*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
sudo systemctl reload ssh

# firewall: только SSH, HTTP, HTTPS
sudo ufw default deny incoming
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable

# Docker Engine и Compose v2
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy      # перелогиниться
```

DNS: A-запись домена (учебный поддомен кафедры) → IP сервера. Проверка: `dig +short roombook.example.edu`.

## 2. Первый запуск

```bash
sudo mkdir -p /srv/roombook && sudo chown deploy: /srv/roombook
git clone https://github.com/magavyanov08/roombook.git /srv/roombook
cd /srv/roombook
cp .env.example .env
chmod 600 .env
```

Заполнить `.env` новыми значениями — **не теми, что в разработке**:

```bash
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" .env
sed -i "s|^ROOMBOOK_SECRET_KEY=.*|ROOMBOOK_SECRET_KEY=$(openssl rand -hex 32)|" .env
sed -i 's|^ROOMBOOK_CORS_ORIGINS=.*|ROOMBOOK_CORS_ORIGINS=["https://roombook.example.edu"]|' .env
```

`WEB_BIND=127.0.0.1` оставить: порт 8080 доступен только Nginx на этом же сервере.

```bash
docker compose up -d --build
docker compose ps                      # db, api, web — healthy
docker compose logs --tail=50 api      # «Running upgrade … -> 0004»
docker compose --profile seed run --rm seed
```

## 3. HTTPS

```bash
export DOMAIN=roombook.example.edu
sudo mkdir -p /var/www/certbot
sudo certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" --email you@example.edu --agree-tos -n \
  || sudo certbot certonly --standalone -d "$DOMAIN" --email you@example.edu --agree-tos -n --pre-hook "systemctl stop nginx" --post-hook "systemctl start nginx"
envsubst '${DOMAIN}' < deploy/nginx/roombook.conf | sudo tee /etc/nginx/sites-available/roombook >/dev/null
sudo ln -sf /etc/nginx/sites-available/roombook /etc/nginx/sites-enabled/roombook
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Продление: `systemctl list-timers | grep certbot` — таймер ставится пакетом; проверка — `sudo certbot renew --dry-run`. После продления Nginx перечитывает сертификат: `echo 'deploy-hook = systemctl reload nginx' | sudo tee -a /etc/letsencrypt/cli.ini`.

Проверка: `curl -I http://$DOMAIN` → `301` на https; `curl -I https://$DOMAIN/rooms/5` → `200`.

## 4. Обновление (повторное развёртывание)

```bash
cd /srv/roombook
deploy/backup.sh                       # копия перед обновлением
git pull
docker compose up -d --build           # миграции применяются при старте api
docker compose ps
curl -fsS https://roombook.example.edu/api/v1/rooms?size=1 >/dev/null && echo OK
```

Откат: `git checkout <предыдущий тег или коммит> && docker compose up -d --build`; если новая миграция уже применилась — `docker compose exec api alembic downgrade -1` до переключения кода.

## 5. Резервное копирование и восстановление

```bash
deploy/backup.sh                                    # /var/backups/roombook/roombook-YYYYMMDD-HHMMSS.dump, хранится 14 дней
deploy/restore-check.sh /var/backups/roombook/roombook-….dump   # восстанавливает во временную базу и сверяет число строк
```

Ежедневно в 03:15:

```bash
( crontab -l 2>/dev/null; echo "15 3 * * * /srv/roombook/deploy/backup.sh >> /var/log/roombook-backup.log 2>&1" ) | crontab -
```

Полное восстановление рабочей базы из копии:

```bash
docker compose stop api web
docker compose exec -T db dropdb -U roombook roombook
docker compose exec -T db createdb -U roombook roombook
docker compose exec -T db pg_restore -U roombook -d roombook --no-owner < /var/backups/roombook/roombook-….dump
docker compose start api web
```

## 6. Журналы и перезапуск

- Политика `restart: unless-stopped` у всех сервисов; после перезагрузки сервера контейнеры поднимаются сами (`systemctl is-enabled docker`).
- Ротация журналов контейнеров — драйвер `json-file`, 10 МБ × 3 файла на сервис (`docker-compose.yml`).
- Журналы: `docker compose logs -f api`, Nginx на сервере — `/var/log/nginx/`.

## 7. Диагностика: «приложение недоступно — первые три команды»

```bash
docker compose ps                        # все ли сервисы running/healthy, нет ли перезапусков
docker compose logs --tail=100 api web   # ошибка старта, миграции, 5xx; по X-Request-ID из интерфейса — grep
sudo nginx -t && sudo systemctl status nginx --no-pager   # внешний Nginx и сертификат
```

Дальше: `curl -s localhost:8080/healthz` (контейнер web), `docker compose exec api python -c "import urllib.request;print(urllib.request.urlopen('http://127.0.0.1:8000/health').read())"` (API), `docker compose exec db pg_isready` (БД), `df -h` (место на диске), `sudo certbot certificates` (срок сертификата).
