#!/usr/bin/env bash
set -euo pipefail
# Genera un ZIP limpio de ORVEX para auditorías de código fuente.
# Excluye artefactos que hicieron que un escáner estático reportara
# Node.js/PostgreSQL/demoApp.ts fantasmas (Ejecución #2 - 69.57%).
#
# Uso:  bash scripts/package-clean-zip.sh [archivo-salida]
# Salida por defecto: orvex-clean-source.zip en la raíz del repo.

cd "$(dirname "$0")/.."
SALIDA="${1:-orvex-clean-source.zip}"

EXCLUIR=(
  -x '.git/*'
  -x '.venv/*'
  -x 'node_modules/*'
  -x '*/node_modules/*'
  -x 'frontend/dist/*'
  -x 'backend/vendor/*'
  -x 'backend/storage/app/backups/*'
  -x 'backend/storage/logs/*'
  -x 'backend/storage/framework/cache/*'
  -x 'backend/storage/framework/sessions/*'
  -x 'backend/storage/framework/views/*'
  -x 'backend/storage/app/db/*.sqlite'
  -x '*.zip'
  -x '*.tar.gz'
  -x '*.log'
  -x '.env'
)

rm -f "$SALIDA"
zip -r -q "$SALIDA" \
  AGENTS.md README.md GUIA_ESTUDIO.md \
  compose.yaml compose.local.yaml compose.dev-postgres.yaml compose.production-media.yaml \
  nginx.conf \
  ai-service scripts docs \
  backend frontend \
  "${EXCLUIR[@]}"

echo "ZIP limpio generado: $SALIDA"
echo "Verifica contenido con: unzip -l $SALIDA | grep -E 'demoApp|node_modules|vendor|backups|.git/' || echo 'LIMPIO'"
