# ORVEX — REGLAS DE ARQUITECTURA Y DOMINIO PARA AGENTES IA

## 1. STACK, SERVIDOR E INFRAESTRUCTURA REAL

- **Backend:** Laravel 13 (PHP 8.3+), Sanctum 4 (SPA con cookies HttpOnly + CSRF), SQLite (tests y dev), PostgreSQL/SQLite en producción.
- **Frontend:** React 18.3, TypeScript 5.5 (compilación estricta `tsc && vite build`), Vite 5, Tailwind CSS 3, Motion 14.9, Three.js (`@react-three/fiber`, `@react-three/drei`).
- **Servidor Web / Reverse Proxy:** **Caddy** (gestiona SSL automático para `https://orvex.proyectoscampus.top` y cabeceras de seguridad/CSP). Si se agregan dominios externos (pasarelas, APIs, S3), revisar la configuración de CSP en el `Caddyfile`.
- **Almacenamiento de Archivos (Object Storage S3):** Todo archivo estático o generado dinámicamente (**imágenes, videos y PDFs de facturas/recibos**) DEBE guardarse en el disco configurado en `config('filesystems.default')` —en producción `object` (S3), el mismo que resuelve `MediaUrl::for` y monta `compose.production-media.yaml`— usando `Storage::disk(config('filesystems.default'))`. No fuerces `Storage::disk('s3')`: eso duplicaría variables de entorno y apuntaría a otro bucket. Prohibido guardar archivos persistentes en `storage/app/public` local, ya que los contenedores Docker son efímeros.
- **Despliegue (Deploy):** Docker Compose (`orvex_backend`, `orvex_frontend`) en VPS `<VPS_IP>` mediante `vps_deploy.py` (git bare repo -> merge FF -> rebuild de imágenes).

## 2. REGLAS DE NEGOCIO INQUEBRANTABLES (B2B vs B2C)

El sistema maneja 5 roles en `users.role` y **dos flujos de compra totalmente separados** que NUNCA deben mezclarse:

1. **Flujo Matriz ORVEX (`POST /api/orders`):**
   - `b2b_customer` (requiere `approval_status === 'approved'`): Compra al por mayor para abastecer su tienda (`stores`). Aplica `product_volume_prices`, compra a crédito validando su cupo disponible y pasa a `DispatchView` para surtir `store_inventory`.
   - `customer` (B2C): Compra al detal en ORVEX, paga con pasarela (Wompi) y recibe factura PDF (`ORV-FAC-...`) almacenada en Object Storage S3.
2. **Flujo Storefront Local (`POST /api/stores/{slug}/orders`):**
   - `customer` compra del inventario local (`store_inventory`) de una tienda B2B en moneda local (`store_orders` + `tracking_token`).
3. **Otros roles:** `admin`, `commissioner`, `supplier` / `vendedor`.

## 3. ESTÁNDARES DE CÓDIGO, VERIFICACIÓN Y DESPLIEGUE

- **Backend:** Usa `DB::transaction()` en stock, órdenes y pagos. Valida con Form Requests. Nunca confíes en precios enviados desde React.
- **Frontend:** Usa `services/api.ts` (`apiFetch` con CSRF). Cero `any` en TypeScript.
- **Verificación Obligatoria:** Antes de cerrar cualquier tarea, ejecuta `php artisan test` y `npm run build` hasta que ambos pasen con 0 errores.
- **Protocolo de Deploy:** Prepara los commits en Git limpios, pero **NUNCA ejecutes `git push` ni `vps_deploy.py` sin confirmación explícita del usuario**.
