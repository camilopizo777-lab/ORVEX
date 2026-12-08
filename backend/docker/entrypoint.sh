#!/bin/sh
set -eu

DB_DIRECTORY=/var/www/storage/app/db
DB_FILE="$DB_DIRECTORY/database.sqlite"
KEY_FILE="$DB_DIRECTORY/app.key"

mkdir -p "$DB_DIRECTORY" /var/www/storage/app/public/products/catalog /var/www/storage/framework/cache/data /var/www/storage/framework/sessions /var/www/storage/framework/views /var/www/bootstrap/cache
if [ -d /var/www/orvex-catalog-seed ]; then
    cp -an /var/www/orvex-catalog-seed/. /var/www/storage/app/public/products/catalog/
fi
touch "$DB_FILE"

# Configuración de correo persistente (fuera del repo; inyectada por el operador en el volumen).
if [ -f "$DB_DIRECTORY/mail.env" ] && [ ! -f /var/www/.env ]; then
    cp "$DB_DIRECTORY/mail.env" /var/www/.env
    chmod 600 /var/www/.env
fi

if [ ! -L /var/www/public/storage ]; then
    php artisan storage:link
fi

if [ -z "${APP_KEY:-}" ]; then
    if [ -f "$KEY_FILE" ]; then
        APP_KEY="$(cat "$KEY_FILE")"
    else
        APP_KEY="$(php artisan key:generate --show)"
        printf '%s' "$APP_KEY" > "$KEY_FILE"
    fi
    export APP_KEY
fi

chown -R www-data:www-data /var/www/storage /var/www/bootstrap/cache
chmod -R ug+rwX /var/www/storage /var/www/bootstrap/cache
php artisan migrate --force
php artisan db:seed --force
# TC-PERF-01: configura caches de routes/config/views para reducir latencia P95.
php artisan optimize --no-interaction

if [ "${ORVEX_SCHEDULER:-true}" = "true" ]; then
    (php artisan schedule:work --no-interaction >> /var/www/storage/logs/scheduler.log 2>&1 &)
fi

exec apache2-foreground
