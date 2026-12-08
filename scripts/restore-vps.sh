#!/bin/sh
# Restaura un backup completo de ORVEX. DEBE ejecutarse con el proyecto detenido.
# Uso: sh /opt/apps/orvex/scripts/restore-vps.sh /opt/backups/orvex/orvex-full-AAAA-MM-DD-HHMMSS.tar.gz
set -eu

ARCHIVO=${1:-}
if [ -z "$ARCHIVO" ] || [ ! -f "$ARCHIVO" ]; then
  echo "Uso: $0 <archivo.tar.gz>"
  exit 1
fi

echo "ADVERTENCIA: esto sobrescribe los volumenes orvex_sqlite y orvex_media y el .env."
printf 'Escribe SI para continuar: '
read -r CONFIRMACION
[ "$CONFIRMACION" = "SI" ] || { echo "Cancelado."; exit 1; }

cd /opt/apps/orvex
docker compose -f compose.yaml -f compose.production-media.yaml down

docker run --rm \
  -v orvex_sqlite:/destino/sqlite \
  -v orvex_media:/destino/media \
  -v /opt/apps/orvex/.env:/destino/secrets/env \
  -v "$ARCHIVO":/backup/backup.tar.gz:ro \
  alpine:3.20 \
  sh -c 'rm -rf /destino/sqlite/* /destino/media/* && \
         tar xzf /backup/backup.tar.gz -C /tmp && \
         cp -a /tmp/sqlite/. /destino/sqlite/ && \
         cp -a /tmp/media/. /destino/media/ && \
         cp -a /tmp/secrets/env /destino/secrets/env'

echo "Restauracion lista. Levanta el proyecto con:"
echo "docker compose -f compose.yaml -f compose.production-media.yaml up -d --build"
