# Лог развёртывания When-End на Debian сервере

**Дата:** 19 ноября 2025  
**Цель:** Миграция проекта When-End с Windows на домашний Debian сервер (ASUS X550V)

## Информация о сервере

**Сервер:**
- Хост: forzone-debian
- IP: 100.85.123.39 (Tailscale)
- ОС: Debian 12 (bookworm)
- Пользователь: sempai
- Пароль: Sempai_0880
- Путь проекта: `/home/sempai/projects/when-end`

**Установленное ПО:**
- Docker: 20.10.24
- docker-compose: 1.29.2 / v2.37.3
- cloudflared: 2025.11.1
- Nginx (порт 80 занят другими сервисами)

**Существующие сервисы:**
- Cockpit, Jellyfin, qBittorrent, Sonarr, Radarr, Jackett

## Архитектура приложения

**Стек технологий:**
- Backend: FastAPI (Python 3.11), SQLAlchemy, Alembic
- Frontend: React + Vite + TypeScript + Tailwind CSS
- Database: PostgreSQL 15
- Storage: MinIO (S3-compatible)
- Reverse Proxy: Caddy 2
- SSL/Domain: Cloudflare Tunnel

**Доменное имя:** https://when-end.forzone.uk/

**Сетевая архитектура:**
```
Internet → Cloudflare → Cloudflare Tunnel (cloudflared) → 
localhost:3000 (Caddy) → frontend:5173 / backend:8000
```

## Выполненные шаги

### 1. Настройка SSH подключения

**Файл:** `c:\Users\znoos\.ssh\config`

```
Host forzone-debian
    HostName 100.85.123.39
    User sempai
    Port 22
    PreferredAuthentications password
    ServerAliveInterval 30
    ServerAliveCountMax 3
```

**Проверка подключения:**
```bash
ssh forzone-debian
```

### 2. Перенос файлов проекта

**Команда:**
```powershell
scp -r C:\Users\znoos\Desktop\work\when-end-private-main\* forzone-debian:~/projects/when-end/
```

**Размер:** ~191 МБ (включая node_modules)

### 3. Настройка окружения (.env)

**Файл:** `/home/sempai/projects/when-end/.env`

**Ключевые параметры:**
```env
ENVIRONMENT=production
DEBUG=false

# URLs
FRONTEND_URL=https://when-end.forzone.uk
BACKEND_URL=https://when-end.forzone.uk/api

# Database
DATABASE_URL=postgresql://countdowns:countdowns_password@db:5432/countdowns_db

# Storage (MinIO S3)
STORAGE_TYPE=s3
S3_ENDPOINT=http://minio:9000
S3_BUCKET_NAME=countdowns
S3_ACCESS_KEY=minio_access_key
S3_SECRET_KEY=minio_secret_key

# Google OAuth (сохранены оригинальные)
GOOGLE_CLIENT_ID=<твой_client_id>
GOOGLE_CLIENT_SECRET=<твой_secret>

# JWT
SECRET_KEY=<твой_secret_key>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

### 4. Установка и настройка Cloudflare Tunnel

**Установка cloudflared:**
```bash
wget https://github.com/cloudflare/cloudflared/releases/download/2025.11.1/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared-linux-amd64.deb
```

**Tunnel ID:** da0e3c23-45fb-4074-afc6-f4cbe6e9f531

**Файл конфигурации:** `/home/sempai/projects/when-end/cloudflared-config.yml`
```yaml
tunnel: da0e3c23-45fb-4074-afc6-f4cbe6e9f531
credentials-file: /home/sempai/projects/when-end/da0e3c23-45fb-4074-afc6-f4cbe6e9f531.json

ingress:
  - hostname: when-end.forzone.uk
    service: http://localhost:3000
  - service: http_status:404
```

**Systemd сервис:** `/etc/systemd/system/cloudflared-when-end.service`
```ini
[Unit]
Description=Cloudflare Tunnel for When-End
After=network.target

[Service]
Type=simple
User=sempai
ExecStart=/usr/bin/cloudflared tunnel --config /home/sempai/projects/when-end/cloudflared-config.yml run
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

**Активация:**
```bash
sudo systemctl enable cloudflared-when-end.service
sudo systemctl start cloudflared-when-end.service
```

### 5. Настройка Caddy (Reverse Proxy)

**Файл:** `/home/sempai/projects/when-end/ops/Caddyfile`

```
:3000 {
    handle /api/* {
        reverse_proxy backend:8000
    }

    handle {
        reverse_proxy frontend:5173
    }
}
```

**Изменения в docker-compose.yml:**
- Закомментирован порт 443:443 (SSL через Cloudflare)
- Caddy слушает только порт 3000

### 6. Решение проблемы с Frontend Docker образом

**Проблема:** Alpine Linux (musl libc) несовместим с pre-compiled бинарниками Vite

**Решение:** Переход с `node:20-alpine` на `node:20-slim` (Debian-based)

**Финальный Dockerfile:** `/home/sempai/projects/when-end/frontend/Dockerfile`
```dockerfile
FROM node:20-slim

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy application code
COPY . .

# Fix permissions for npm binaries
RUN chmod +x /app/node_modules/.bin/*

# Expose port
EXPOSE 5173

# Start dev server
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
```

**Сборка:**
```bash
cd ~/projects/when-end
docker-compose build frontend
docker-compose up -d frontend
```

### 7. Автозапуск контейнеров через systemd

**Файл:** `/etc/systemd/system/when-end.service`

```ini
[Unit]
Description=When-End Countdown Application
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/home/sempai/projects/when-end
ExecStart=/usr/bin/docker-compose up -d
ExecStop=/usr/bin/docker-compose down
User=sempai
Group=sempai

[Install]
WantedBy=multi-user.target
```

**Активация:**
```bash
sudo systemctl enable when-end.service
sudo systemctl start when-end.service
```

## Запущенные контейнеры

**Проверка статуса:**
```bash
cd ~/projects/when-end
docker-compose ps
```

**Контейнеры:**
1. `countdowns_db` - PostgreSQL 15 (порт 5432) - **Up (healthy)**
2. `countdowns_minio` - MinIO S3 (порты 9000, 9001) - **Up (healthy)**
3. `countdowns_backend` - FastAPI (порт 8000) - **Up**
4. `countdowns_frontend` - Vite dev server (порт 5173) - **Up**
5. `countdowns_caddy` - Caddy reverse proxy (порт 3000) - **Up**

**Docker Network:** countdowns_network (bridge)

## Проверка работоспособности

### Проверка контейнеров
```bash
ssh forzone-debian "cd ~/projects/when-end && docker-compose ps"
```

### Проверка логов
```bash
# Frontend (Vite)
docker logs countdowns_frontend --tail 30

# Backend (FastAPI)
docker logs countdowns_backend --tail 30

# Caddy
docker logs countdowns_caddy --tail 30
```

### Проверка сайта
- **URL:** https://when-end.forzone.uk/
- **Статус:** ✅ Работает (показывает страницу входа с Google OAuth)

### Проверка Cloudflare Tunnel
```bash
sudo systemctl status cloudflared-when-end.service
```
**Статус:** ✅ 4 активных подключения

## Управление сервисами

### Остановка/запуск контейнеров
```bash
cd ~/projects/when-end

# Остановить все
docker-compose down

# Запустить все
docker-compose up -d

# Пересобрать конкретный контейнер
docker-compose build frontend
docker-compose up -d frontend

# Просмотр логов в реальном времени
docker-compose logs -f frontend
```

### Управление systemd сервисами
```bash
# When-End контейнеры
sudo systemctl status when-end.service
sudo systemctl restart when-end.service

# Cloudflare Tunnel
sudo systemctl status cloudflared-when-end.service
sudo systemctl restart cloudflared-when-end.service
```

## Решённые проблемы

### Проблема 1: Frontend Exit 126 / Exit 127
**Ошибка:** `vite: cannot execute: required file not found` / `vite: Permission denied`

**Причина:** 
- Alpine Linux использует musl libc вместо glibc
- Pre-compiled бинарники Vite несовместимы с musl
- Недостаточные права на файлы в node_modules/.bin/

**Решение:**
1. Переход с `node:20-alpine` на `node:20-slim`
2. Добавление `RUN chmod +x /app/node_modules/.bin/*` после COPY
3. Использование `CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]`

### Проблема 2: Порт 80 занят
**Причина:** Nginx уже использует порт 80 для других сервисов

**Решение:** 
- Caddy слушает только порт 3000
- Cloudflare Tunnel проксирует на localhost:3000
- SSL обрабатывается Cloudflare (не нужен Let's Encrypt)

## Важные замечания

1. **Google OAuth:** Callback URL должен быть настроен в Google Console:
   - Authorized redirect URIs: `https://when-end.forzone.uk/api/auth/google/callback`

2. **MinIO Console:** Доступен на http://100.85.123.39:9001
   - Access Key: minio_access_key
   - Secret Key: minio_secret_key

3. **Backend API:** Доступен через https://when-end.forzone.uk/api/
   - Health check: https://when-end.forzone.uk/api/health

4. **Алимбик миграции:** Применяются автоматически при старте backend контейнера

5. **Режим разработки:** Frontend работает в dev режиме (Vite HMR)
   - Для production: изменить CMD на `npm run build && npm run preview`

## Файлы для резервного копирования

**Критически важные:**
1. `/home/sempai/projects/when-end/.env` - переменные окружения
2. `/home/sempai/projects/when-end/da0e3c23-45fb-4074-afc6-f4cbe6e9f531.json` - Cloudflare credentials
3. `/home/sempai/projects/when-end/cloudflared-config.yml` - Cloudflare config
4. `/etc/systemd/system/when-end.service` - systemd сервис контейнеров
5. `/etc/systemd/system/cloudflared-when-end.service` - systemd сервис туннеля

**База данных:**
```bash
# Backup
docker exec countdowns_db pg_dump -U countdowns countdowns_db > backup.sql

# Restore
docker exec -i countdowns_db psql -U countdowns countdowns_db < backup.sql
```

**MinIO данные:**
- Volume: `when-end_minio_data`
- Backup: `docker run --rm -v when-end_minio_data:/data -v $(pwd):/backup alpine tar czf /backup/minio_backup.tar.gz /data`

## Проверка после перезагрузки сервера

```bash
# 1. Проверить Docker
sudo systemctl status docker

# 2. Проверить When-End сервис
sudo systemctl status when-end.service

# 3. Проверить контейнеры
cd ~/projects/when-end && docker-compose ps

# 4. Проверить Cloudflare Tunnel
sudo systemctl status cloudflared-when-end.service

# 5. Проверить сайт
curl -I https://when-end.forzone.uk/
```

## Полезные команды

### Мониторинг
```bash
# Использование ресурсов контейнерами
docker stats

# Логи всех сервисов
cd ~/projects/when-end && docker-compose logs -f

# Проверка сети
docker network inspect countdowns_network
```

### Очистка
```bash
# Удалить неиспользуемые образы
docker image prune -a

# Удалить неиспользуемые volumes
docker volume prune

# Полная очистка Docker
docker system prune -a --volumes
```

### Обновление кода
```bash
# На локальной машине
scp -r C:\Users\znoos\Desktop\work\when-end-private-main\backend forzone-debian:~/projects/when-end/
scp -r C:\Users\znoos\Desktop\work\when-end-private-main\frontend forzone-debian:~/projects/when-end/

# На сервере
cd ~/projects/when-end
docker-compose build backend frontend
docker-compose up -d backend frontend
```

## Контакты и ссылки

- **Домен:** https://when-end.forzone.uk/
- **Сервер:** 100.85.123.39 (Tailscale)
- **Cloudflare Dashboard:** https://dash.cloudflare.com/
- **Tunnel ID:** da0e3c23-45fb-4074-afc6-f4cbe6e9f531

---

**Статус развёртывания:** ✅ ЗАВЕРШЕНО УСПЕШНО  
**Дата завершения:** 19 ноября 2025  
**Время работы:** ~2-3 часа

**Все сервисы работают, сайт доступен, автозапуск настроен.**
