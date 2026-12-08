# Runbook operativo — ORVEX

## Salud del sistema

- Endpoint público: `https://orvex.proyectoscampus.top/api/health`
- Panel admin: **Monitoreo y backups** (`/api/admin/observabilidad`).
- Cada respuesta API incluye la cabecera `X-Request-Id` para correlacionar logs.
- Alertas por correo: cada 10 minutos se revisa tasa de errores 5xx, trabajos fallidos y espacio en disco. Se envían a `OBSERVABILITY_ALERT_EMAIL`.
- Probar una alerta manualmente:
  ```sh
  docker exec orvex_backend php artisan observability:check --force
  ```

## Backups

### Automáticos
- Laravel crea `storage/app/backups/orvex-AAAA-MM-DD-HHMMSS.zip` todos los días a las 03:00 con base de datos y `app.key`.
- Retención: 7 días (configurable con `BACKUP_RETENTION_DAYS`).
- Script completo (volúmenes + `.env`) en `scripts/backup-vps.sh`, programado con cron diario.

### Manual
```sh
docker exec orvex_backend php artisan orvex:backup
sh /opt/apps/orvex/scripts/backup-vps.sh
```

### Restauración
```sh
sh /opt/apps/orvex/scripts/restore-vps.sh /opt/backups/orvex/orvex-full-AAAA-MM-DD-HHMMSS.tar.gz
```
Luego:
```sh
cd /opt/apps/orvex
docker compose -f compose.yaml -f compose.production-media.yaml up -d --build
```

## Despliegue

```sh
git push vps main:master main:main
ssh root@<VPS_IP>
cd /opt/apps/orvex
git fetch vps && git merge --ff-only vps/main
sh scripts/backup-vps.sh
docker compose -f compose.yaml -f compose.production-media.yaml up --build -d
```

## Rollback rápido

1. Restaurar backup con `scripts/restore-vps.sh`.
2. Levantar contenedores.
3. Verificar `/api/health` y `/`.

## Tareas programadas

| Frecuencia | Comando |
|---|---|
| Cada 10 min | `observability:check` |
| Diaria | `observability:cleanup` |
| 03:00 | `orvex:backup` |
| Diaria (cron host) | `scripts/backup-vps.sh` |
