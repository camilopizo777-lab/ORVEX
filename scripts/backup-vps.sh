#!/bin/sh
# Backup completo de ORVEX en el VPS: volumen SQLite + volumen de medios + .env
# Uso: sh /opt/apps/orvex/scripts/backup-vps.sh
set -eu

FECHA=$(date +%F-%H%M%S)
DESTINO=/opt/backups/orvex
ARCHIVO="$DESTINO/orvex-full-$FECHA.tar.gz"
NOMBRE=$(basename "$ARCHIVO")

mkdir -p "$DESTINO"

# Se empaqueta desde un directorio de trabajo para conservar tres prefijos claros.
docker run --rm \
  -v orvex_sqlite:/origen/sqlite:ro \
  -v orvex_media:/origen/media:ro \
  -v /opt/apps/orvex/.env:/origen/secrets/env:ro \
  -v "$DESTINO":/backup \
  alpine:3.20 \
  sh -c 'mkdir -p /tmp/backup/sqlite /tmp/backup/media /tmp/backup/secrets && \
         cp -a /origen/sqlite/. /tmp/backup/sqlite/ && \
         cp -a /origen/media/. /tmp/backup/media/ && \
         cp -a /origen/secrets/env /tmp/backup/secrets/env && \
         tar czf /backup/'"$NOMBRE"' -C /tmp/backup sqlite media secrets'

chmod 600 "$ARCHIVO"

# Retencion: conservar los ultimos 7 dias
find "$DESTINO" -name 'orvex-full-*.tar.gz' -mtime +7 -delete

echo "Backup creado: $ARCHIVO"
