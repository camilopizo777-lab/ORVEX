#!/usr/bin/env bash
# Rollback ORVEX: revierte el último commit en el VPS, reconstruye y valida health.
# Uso: ssh root@VPS 'bash /opt/apps/orvex/scripts/rollback.sh'
set -euo pipefail
cd /opt/apps/orvex

echo '=== GUARDAR ESTADO ACTUAL ==='
git rev-parse HEAD > /tmp/orvex_pre_rollback_sha

echo '=== REVERTIR ULTIMO COMMIT ==='
git revert --no-edit HEAD

echo '=== RECONSTRUIR ==='
docker compose -f compose.yaml -f compose.production-media.yaml up --build -d --force-recreate

echo '=== ESPERAR HEALTH (max 90s) ==='
for i in $(seq 1 30); do
  if curl -fsS --max-time 5 https://orvex.proyectoscampus.top/api/health | grep -q '"estado":"ok"'; then
    echo "ROLLBACK_OK sha=$(git rev-parse --short HEAD)"
    exit 0
  fi
  sleep 3
done

echo 'ROLLBACK_FALLIDO: health no ok; restaurar SHA manual:'
cat /tmp/orvex_pre_rollback_sha
exit 1
