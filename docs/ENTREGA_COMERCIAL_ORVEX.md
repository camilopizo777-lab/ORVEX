# ORVEX Multitienda ? Dossier T?cnico y Comercial (Entrega)

> Documento de auditor?a y puesta en marcha basado en el estado real del c?digo en este repositorio.  
> **No incluye secretos reales.** No ejecutar `git push` ni `vps_deploy.py` sin aprobaci?n expl?cita del due?o.

## 1) Qu? problema resuelve ORVEX

ORVEX separa tres operaciones comerciales que comparten plataforma pero **no se mezclan**:

1. **Matriz ORVEX (B2B mayorista)** ? `POST /api/orders`
   - Compradores `b2b_customer` (con `approval_status === 'approved'`) compran a la matriz para abastecer su tienda.
   - Precios por volumen (`product_volume_prices`), validaci?n de cupo/cr?dito y flujo de despacho (`DispatchView`) que surte inventario local (`store_inventory`).
   - Control de stock/reservas y transacciones DB (`lockForUpdate()` + `DB::transaction()`).

2. **Matriz ORVEX (B2C detal)** ? `POST /api/orders`
   - Compradores `customer` compran al detal en la matriz.
   - Pago por Wompi (firma/verificaci?n server-side), confirmaci?n por webhook y factura PDF (`ORV-FAC-...`) generada y almacenada en Object Storage S3.

3. **Storefront local white-label (tienda B2B)** ? `POST /api/stores/{slug}/orders`
   - Clientes finales compran en `/{slug}` / `/tienda/{slug}` sobre inventario local (`store_inventory`) de una tienda aliada.
   - Moneda local, m?todos de pago configurados por tienda, pedido `store_orders` con `tracking_token` p?blico.
   - Tracking p?blico sin login (`StoreOrderTrackingView`) y equipo de comisionistas con enlace `?ref=`.

**Roles reales (`users.role`)**: `admin`, `b2b_customer`, `customer`, `commissioner`, `supplier` / `vendedor`.

## 2) Mapa de arquitectura y stack

### Backend
- Laravel 13 (PHP 8.3+), Sanctum 4 (SPA cookies HttpOnly + CSRF).
- BD: SQLite (tests/dev) y PostgreSQL/SQLite seg?n entorno.
- Colas: `QUEUE_CONNECTION=database` recomendado en producci?n (compose ya preparado); tests en `sync`.
- Jobs transaccionales: `GenerateInvoiceAndMail` (idempotente para matriz y storefront).
- PDF/facturas: `Storage::disk(config('filesystems.default'))` (S3 en producci?n).

### Frontend
- React 18.3 + TypeScript 5.5 estricto (`tsc && vite build`).
- Vite 5, Tailwind CSS 3, Motion 14.9, Three.js (`@react-three/fiber`, `@react-three/drei`) con carga lazy.
- API ?nica por `frontend/src/services/api.ts` (`apiFetch` con CSRF).

### IA consultiva (sin escrituras en BD)
- `ai-service/main.py` (FastAPI): `/health`, `/rag/search`, `/analytics/stock-rotation`, `/analytics/invoice-ocr`.
- El navegador **nunca** llama al AI-service. El frontend llama a Laravel (`/api/ai/context`, `/api/admin/analytics/stock-rotation`) con `auth:sanctum` + RBAC.
- Laravel aplica timeout corto y **fallback determin?stico** si AI-service no est? disponible.

### Infra / despliegue
- Docker Compose + Nginx (frontend) + PHP Apache (backend) + worker queue.
- Producci?n media: `compose.production-media.yaml`.
- Producci?n PostgreSQL: `compose.production-postgres.yaml` (nuevo override).
- AI-service interno Docker: `compose.ai.yaml` (nuevo override, sin puerto p?blico).
- Healthcheck: `GET /api/health` responde `{"estado":"ok", ...}` y valida DB/storage.
- Archivos persistentes: S3-compatible Object Storage (`config('filesystems.default')`, `FILESYSTEM_DISK=object`).

## 3) Demo en vivo (5 minutos, 5 roles)

> Usar cuentas seed/demo solo en entorno controlado (`ORVEX_DEMO_ACCOUNTS=true`, `ORVEX_DEMO_CATALOG=true` solo donde aplique). No habilitar en producci?n real.

1. **Admin (`admin`)**
   - Inicia sesi?n en panel admin.
   - Muestra dashboard KPIs, cola de pedidos, inventario y la secci?n **?Riesgo de quiebre de stock?** (IA consultiva con fallback).
   - Aprueba solicitud B2B / revisa configuraci?n.

2. **Cliente mayorista B2B (`b2b_customer`, aprobado)**
   - Compra en flujo matriz (`/api/orders`) por volumen/cr?dito seg?n cupo.
   - Muestra que no se mezcla con storefront local.

3. **B2C matriz (`customer`)**
   - Compra detal en matriz, inicia pago Wompi.
   - Webhook confirma pago e idempotencia evita doble procesamiento; factura PDF se encola/genera.

4. **Due?o tienda B2B / operaci?n storefront (`b2b_customer`)**
   - Abre su storefront `/{slug}` (white-label: color/logo/moneda local).
   - Ajusta inventario/campa?as/configuraci?n de tienda.

5. **Comisionista (`commissioner`) + comprador final p?blico**
   - Comparte enlace `/{slug}?ref=...`.
   - Comprador final completa checkout local (`/api/stores/{slug}/orders`), recibe confirmaci?n con `tracking_token`.
   - Abre tracking p?blico `/tienda/{slug}?track=...` (sin login). Comisionista ve ventas/comisi?n en su dashboard.

## 4) Checklist pre-deploy a producci?n (antes de `vps_deploy.py`)

**Aprobaci?n humana obligatoria** antes de `git push` / `vps_deploy.py`.

1. **Variables y secretos (.env / secret manager)**
   - Backend: `APP_KEY`, `APP_URL`, `APP_ENV=production`, `APP_DEBUG=false`.
   - DB: `DB_CONNECTION=pgsql` + `PG_HOST/PG_PORT/PG_DATABASE/PG_USER/PG_PASSWORD` (o equivalentes).
   - Sesi?n/CORS/Sanctum: `CORS_ALLOWED_ORIGINS`, `SANCTUM_STATEFUL_DOMAINS`, cookies seguras.
   - Storage S3: `FILESYSTEM_DISK=object`, `OBJECT_STORAGE_*` (sin claves en repo).
   - Wompi: `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`.
   - 99Env?os: `N99_ENVIOS_*` (HMAC secret incluido).
   - Correo/facturas: `RESEND_API_KEY` y remitentes.
   - IA: `AI_SERVICE_URL=http://orvex_ai:8001` (cuando se use `compose.ai.yaml`).
   - Frontend build: `VITE_OBJECT_STORAGE_URL`, `VITE_N8N_CHAT_WEBHOOK_URL` (si aplica).
   - Flags demo: `ORVEX_DEMO_ACCOUNTS=false`, `ORVEX_DEMO_CATALOG=false` en producci?n.

2. **Infra/compose**
   - Levantar con overrides de producci?n (ejemplo):
     `docker compose -f compose.yaml -f compose.production-media.yaml -f compose.production-postgres.yaml -f compose.ai.yaml up -d --build`
   - Confirmar `orvex_queue` activo (`queue:work`) y `QUEUE_CONNECTION=database`.
   - Confirmar `orvex_ai` healthy (`/health`) solo en red interna.

3. **Migraciones y datos**
   - Backup de BD/objetos antes de migrar.
   - Ejecutar migraciones en ventana controlada: `php artisan migrate --force`.
   - Verificar `storage`/S3 y permisos.

4. **Seguridad y smoke tests**
   - `GET /api/health` => `{"estado":"ok"...}`.
   - Login admin/B2B/B2C, checkout B2C Wompi (sandbox/prod seg?n entorno), webhook firmado.
   - Storefront `/{slug}`: checkout local, confirmaci?n, tracking por token.
   - Verificar CSP/CORS (sin `*` con credenciales), HTTPS/HSTS y cabeceras.

5. **Operaci?n**
   - Monitorear cola, logs, webhooks, errores 5xx y alertas.
   - Confirmar backups y procedimiento de rollback.

## 5) Verificaci?n local de esta entrega

Ejecutado en esta fase (ver reporte de entrega):
- `cd backend && php artisan test` (255+ passed, 0 fallos)
- `cd frontend && npm run build` (0 errores)
- `python -m py_compile ai-service/main.py`

## 6) Archivos de infraestructura relevantes

- `compose.yaml` (base)
- `compose.production-media.yaml` (volumen media)
- `compose.production-postgres.yaml` (PostgreSQL prod, sin secretos hardcodeados)
- `compose.ai.yaml` (AI-service interno, healthcheck, sin puerto p?blico)
- `compose.dev-postgres.yaml` (dev local)
- `nginx.conf` (CSP/cabeceras/proxy)
- `backend/.env.example`, `frontend/.env.example`
