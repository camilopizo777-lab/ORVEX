# GUÍA DE ESTUDIO Y NAVEGACIÓN — ORVEX

> Objetivo: saber **dónde está cada cosa** y cómo encontrarla rápido.
> Todo lo que aparece aquí existe en el repo. Radio de búsqueda: raíz del proyecto.

---

## 1. Mapa mental en 30 segundos

```
ecommerce-multitienda/
├─ backend/                 ← Laravel 13 + Sanctum (API, BD, reglas de negocio)
│  ├─ routes/api.php        ← TODOS LOS ENDPOINTS (fuente de verdad)
│  ├─ app/Http/Controllers/Api/  ← Lógica de cada endpoint (20 controladores)
│  ├─ app/Models/            ← 24 modelos Eloquent (tablas y relaciones)
│  ├─ database/migrations/   ← 28 migraciones (esquema de BD)
│  ├─ database/seeders/      ← Datos iniciales y demo
│  ├─ app/Http/Middleware/   ← role, VerifyApiOrigin
│  ├─ config/                ← cors, auth, session, services, cache, queue
│  └─ tests/Feature/         ← Pruebas (43 tests)
├─ frontend/                ← React 18 + TypeScript + Vite
│  ├─ src/App.tsx            ← ORQUESTADOR (2.915 líneas, ~90 useState)
│  ├─ src/components/        ← Componentes por dominio (admin, cart, customer, store...)
│  ├─ src/store/             ← StoreContext (filtros, favoritos, divisa)
│  ├─ src/hooks/             ← useAuth, useCart (existen pero NO se usan)
│  ├─ src/services/api.ts    ← Cliente API con ApiError (solo lo usa LoginView)
│  ├─ src/types/index.ts     ← Tipos del dominio
│  ├─ src/utils/             ← format.ts, constants.ts
│  └─ public/media/          ← videos, campañas, imágenes
├─ compose.yaml             ← Servicios Docker (sin puertos = producción)
├─ compose.local.yaml       ← Publica 8080:80 (desarrollo)
├─ compose.production-media.yaml ← Volumen de imágenes en producción
├─ Dockerfile               ← Frontend multi-stage (node → nginx)
├─ nginx.conf               ← Proxy /api y /storage + cabeceras de seguridad
├─ .github/workflows/ci.yml ← Pruebas + build en GitHub
└─ README.md                ← Documentación funcional
```

---

## 2. Si el instructor dice… ve aquí

| Pregunta | Archivo | Qué buscar dentro |
|---|---|---|
| “Muéstrame todos los endpoints” | `backend/routes/api.php` | `Route::` |
| “¿Dónde se valida el login?” | `backend/app/Http/Controllers/Api/AuthController.php` | `function login`, `$request->validate` |
| “¿Cómo se aprueba un cliente B2B?” | `AuthController.php` | `function approve`, `lockForUpdate` |
| “¿Dónde se descuenta el stock?” | `AdminOrderController.php` | `function confirm`, `decrement`, `ProductStockMovement` |
| “¿Cómo se calcula el precio?” | `backend/app/Models/Product.php` | `priceForCountryAndQuantity` |
| “¿Dónde están los precios por volumen?” | `app/Models/ProductVolumePrice.php` + migración `000019` | `minimum_quantity` |
| “¿Cómo funciona una tienda del cliente?” | `StoreCustomerOrderController.php` | `store()`, `ownedStore()`, `retail_prices` |
| “¿Qué pasa con Wompi?” | `WompiController.php` | `checkout`, `webhook`, `hash_equals` |
| “¿Dónde están las cotizaciones?” | `QuoteRequestController.php` | `store`, `adminUpdate` |
| “¿Y las devoluciones?” | `ReturnRequestController.php` | `store`, `adminUpdate` |
| “¿Dónde están los comisionistas?” | `AdminCommissionerController.php` + `CommissionerDashboardController.php` | `Str::random`, `5 / 100` |
| “¿Dónde se crean las campañas?” | `CampaignController.php` | `save`, `scopePublished` |
| “¿Dónde está el esquema de la BD?” | `backend/database/migrations/` | `Schema::create` |
| “¿Qué tablas hay?” | migraciones + `app/Models/` | un modelo ≈ una tabla |
| “¿Dónde se configuran roles?” | `app/Http/Middleware/EnsureUserHasRole.php` + `bootstrap/app.php` | alias `role` |
| “¿Dónde está el CORS?” | `backend/config/cors.php` | `allowed_origins` |
| “¿Dónde está el rate limit?” | `backend/bootstrap/app.php` | `throttle:120,1` |
| “¿Dónde están las cabeceras de seguridad?” | `nginx.conf` | `add_header` |
| “¿Dónde se renderiza la home?” | `frontend/src/components/Home.tsx` | `HeroCarousel` |
| “¿Dónde se cambia de vista?” | `frontend/src/App.tsx` | `vistaActual`, `setVistaActual` |
| “¿Cómo detecta la tienda?” | `frontend/src/App.tsx` | `slugDeRuta` |
| “¿Dónde está el carrito?” | `frontend/src/components/cart/CartDrawer.tsx` | `onSendB2BOrder` |
| “¿Dónde está el checkout público?” | `frontend/src/components/store/StoreCheckoutView.tsx` | `datosComprador` |
| “¿Dónde está el panel admin?” | `frontend/src/components/admin/AdminDashboardView.tsx` | `admin-section-*` |
| “¿Dónde se guardan filtros/favoritos?” | `frontend/src/store/StoreContext.tsx` | `storeReducer` |
| “¿Dónde se llama a la API en React?” | `frontend/src/App.tsx` (fetch directo) y `services/api.ts` | `fetch(`, `readJson` |
| “¿Dónde está el deploy?” | `compose.yaml`, `README.md` § Despliegue | `orvex_sqlite`, `orvex_media` |

---

## 3. Comandos rápidos (PowerShell)

```powershell
# Todos los endpoints
Select-String -Path backend\routes\api.php -Pattern 'Route::'

# Solo rutas admin
Select-String -Path backend\routes\api.php -Pattern "prefix\('admin'\)|admin/"

# Todos los controladores y sus métodos
Get-ChildItem backend\app\Http\Controllers\Api -File |
  Select-String -Pattern 'public function'

# Dónde se usa una palabra en todo el backend
Select-String -Path backend\app -Recurse -Pattern 'lockForUpdate|DB::transaction' | Select-Object Path, LineNumber, Line

# Validaciones de request
Select-String -Path backend\app\Http\Controllers\Api -Recurse -Pattern '\$request->validate'

# Todas las migraciones / tablas
Select-String -Path backend\database\migrations -Pattern 'Schema::create'

# Modelos y relaciones
Select-String -Path backend\app\Models -Pattern 'function \w+\(\): (BelongsTo|HasMany|HasOne)'

# Middleware y permisos
Select-String -Path backend\app\Http\Middleware, backend\bootstrap\app.php -Pattern 'role|throttle|verify.api.origin'

# Variables de entorno usadas
Select-String -Path backend -Recurse -Pattern "env\('[A-Z_]+'\)" | Select-Object -Unique Line

# Frontend: vistas y componentes
Select-String -Path frontend\src\App.tsx -Pattern "vistaActual === '<"
Get-ChildItem frontend\src\components -Recurse -Filter *.tsx | Select-Object Name

# Llamadas a API en el frontend
Select-String -Path frontend\src -Recurse -Pattern 'fetch\(|api\.' | Select-Object Path, LineNumber

# Cabeceras de seguridad
Select-String -Path nginx.conf -Pattern 'add_header'

# Endpoints documentados en README
Select-String -Path README.md -Pattern '/api/'
```

---

## 4. Lista completa de endpoints (para memorizar)

### Públicos
| Método | Ruta | Controlador@acción |
|---|---|---|
| POST | `/api/auth/register` | AuthController@register |
| POST | `/api/auth/login` | AuthController@login |
| GET | `/api/products` | StoreController@index |
| GET | `/api/campaigns` | CampaignController@index |
| GET | `/api/stores/{slug}` | StoreController@show |
| POST | `/api/stores/{slug}/orders` | StoreCustomerOrderController@store |
| POST | `/api/payments/wompi/webhook` | WompiController@webhook |

### Autenticados (`auth:sanctum`)
| Método | Ruta | Controlador@acción |
|---|---|---|
| GET | `/api/auth/me` | AuthController@me |
| POST | `/api/auth/logout` | AuthController@logout |
| POST | `/api/auth/change-password` | AuthController@changePassword |
| GET | `/api/user` | AuthController@me |
| POST | `/api/v1/cart` | CartController@validateCart |
| POST | `/api/v1/checkout` | OrderController@store |
| GET | `/api/commissioner/stores/{slug}/dashboard` | CommissionerDashboardController@show |
| GET | `/api/stores/mine/orders` | StoreCustomerOrderController@mine |
| PATCH | `/api/stores/mine/orders/{order}` | StoreCustomerOrderController@updateStatus |
| PUT | `/api/stores/mine/inventory/{product}/prices` | StoreCustomerOrderController@updatePrices |
| GET | `/api/stores/mine/payment-methods` | StoreCustomerOrderController@paymentMethods |
| PUT | `/api/stores/mine/payment-methods` | StoreCustomerOrderController@savePaymentMethods |
| POST | `/api/stores/mine/inventory/{product}/image` | StoreInventoryImageController@store |
| POST | `/api/orders` | OrderController@store |
| POST | `/api/orders/{order}/wompi/checkout` | WompiController@checkout |
| GET | `/api/orders/{order}/wompi/status` | WompiController@status |
| GET | `/api/orders/mine` | OrderController@mine |
| GET | `/api/orders/{order}/receipt` | ReceiptController@showBuyer |
| POST | `/api/quotes` | QuoteRequestController@store |
| GET | `/api/quotes/mine` | QuoteRequestController@mine |
| PATCH | `/api/quotes/{quote}/response` | QuoteRequestController@updateMine |
| GET | `/api/returns/mine` | ReturnRequestController@mine |
| POST | `/api/returns` | ReturnRequestController@store |
| GET | `/api/saved-lists` | SavedListController@index |
| POST | `/api/saved-lists` | SavedListController@store |
| PUT | `/api/saved-lists/{list}` | SavedListController@update |
| DELETE | `/api/saved-lists/{list}` | SavedListController@destroy |
| GET | `/api/notifications` | NotificationController@index |
| PATCH | `/api/notifications/read-all` | NotificationController@readAll |
| PATCH | `/api/notifications/{notification}/read` | NotificationController@read |
| GET | `/api/products/{product}/volume-prices` | VolumePriceController@show |

### Administración (`role:admin`)
| Método | Ruta | Controlador@acción |
|---|---|---|
| GET | `/api/admin/dashboard` | AdminDashboardController@show |
| GET/POST/DELETE | `/api/admin/campaigns...` | CampaignController@adminIndex/store/update/destroy |
| GET/POST | `/api/admin/commissioners` | AdminCommissionerController@index/store |
| PUT | `/api/admin/commissioners/{user}/assignment` | AdminCommissionerController@updateAssignment |
| GET | `/api/admin/orders` | AdminOrderController@index |
| PATCH | `/api/admin/orders/{order}/confirm` | AdminOrderController@confirm |
| PATCH | `/api/admin/orders/{order}/reject` | AdminOrderController@reject |
| GET | `/api/admin/orders/{order}/receipt` | ReceiptController@showAdmin |
| GET/PATCH | `/api/admin/quotes...` | QuoteRequestController@adminIndex/adminUpdate |
| GET/PATCH | `/api/admin/returns...` | ReturnRequestController@adminIndex/adminUpdate |
| POST | `/api/admin/products` | ProductController@store |
| POST | `/api/admin/products/{product}/image` | ProductController@updateImage |
| POST | `/api/admin/products/{product}/restock` | AdminInventoryController@restock |
| PUT | `/api/admin/products/{product}/prices` | AdminInventoryController@updatePrices |
| GET | `/api/admin/products/{product}/history` | AdminInventoryController@history |
| PUT | `/api/admin/products/{product}/volume-prices` | VolumePriceController@replace |
| GET/PUT | `/api/admin/payment-methods` | StoreCustomerOrderController@platformPaymentMethods |
| GET | `/api/admin/requests` | AuthController@requests |
| PATCH | `/api/admin/requests/{user}/approve` | AuthController@approve |
| PATCH | `/api/admin/requests/{user}/reject` | AuthController@reject |

---

## 5. Indicadores de código (patrones que delatan qué está pasando)

| Patrón en el código | Significado |
|---|---|
| `Route::` | Definición de endpoint |
| `->middleware('auth:sanctum')` | Requiere token |
| `->middleware('role:admin')` | RBAC |
| `$request->validate([...])` | Validación server-side |
| `DB::transaction(` | Operación atómica |
| `lockForUpdate()` | Bloqueo pesimista (stock, aprobaciones) |
| `abort_unless(..., 404)` | Ocultar existencia de recursos ajenos |
| `Hash::make` / `Hash::check` / `'password' => 'hashed'` | Password hasheado |
| `createToken('orvex-web', ['*'], now()->addDay())` | Token Sanctum 24 h |
| `priceForCountryAndQuantity(` | Cálculo de precio mayorista |
| `retail_prices` | Precio de reventa de la tienda |
| `ProductStockMovement` / `StoreInventoryMovement` | Auditoría de stock |
| `snapshot` | Copia inmutable para comprobante |
| `hash_equals(` | Validación de firma en tiempo constante |
| `Str::random(32)` | Contraseña temporal de comisionista |
| `must_change_password` | Debe cambiar clave al entrar |
| `throttle:` | Límite de peticiones |
| `verify.api.origin` | Protección CSRF por Origin |
| `add_header` en nginx | Cabeceras de seguridad |
| `vistaActual` en React | Control de pantalla (no hay router) |
| `slugDeRuta` | Detecta `/tienda1` desde la URL |
| `getMediaUrl` | Resuelve imagen/video local o CDN |
| `useReducedMotion` | Accesibilidad de animaciones |
| `fetch(` en App.tsx | Llamada directa a la API |

---

## 6. Orden recomendado de lectura (para estudiar)

1. `README.md` — entender el producto antes que el código.
2. `backend/routes/api.php` — el mapa completo de endpoints.
3. `backend/app/Models/User.php`, `Store.php`, `Product.php` — el corazón del dominio.
4. `backend/database/migrations/2026_10_30_000002_create_stores_table.php` y `000005_create_products_table.php`.
5. `backend/app/Http/Controllers/Api/AuthController.php` — registro, login, aprobación.
6. `backend/app/Http/Controllers/Api/OrderController.php` y `AdminOrderController.php` — flujo mayorista.
7. `backend/app/Http/Controllers/Api/StoreCustomerOrderController.php` — flujo de tienda.
8. `backend/app/Http/Controllers/Api/WompiController.php` — pagos y webhook.
9. `frontend/src/App.tsx` — orquestación y estados.
10. `frontend/src/components/Home.tsx` + `HeroCarousel.tsx` — portada.
11. `frontend/src/components/admin/AdminDashboardView.tsx` — panel admin.
12. `nginx.conf`, `compose.yaml`, `backend/docker/entrypoint.sh` — despliegue.

---

## 7. Datos para responder preguntas típicas

- **¿Cuántos roles hay?** 3: `admin`, `b2b_customer`, `commissioner`. Ver `EnsureUserHasRole.php`.
- **¿Cuántos países?** 4: Colombia (COP), Venezuela (VES), Ecuador (USD), Panamá (USD). Ver `PAISES_CONFIG` en `utils/constants.ts` y `OrderController.php`.
- **¿Cuándo se descuenta stock?** En `AdminOrderController::confirm` (B2B) y al crear pedido en `StoreCustomerOrderController::store` (tienda).
- **¿Qué hace Wompi?** Solo actualiza `payment_status`; no confirma venta ni descuenta stock.
- **¿Qué es un comprobante?** Un `Receipt` con `snapshot` JSON, no factura electrónica.
- **¿Cómo se crea una tienda?** Al aprobar un registro B2B (`AuthController::approve`) o al confirmar el primer pedido mayorista.
- **¿Cómo entra un comisionista?** Solo desde `/{slug}` de su tienda asignada, con clave temporal y cambio obligatorio.
- **¿Dónde están las pruebas?** `backend/tests/Feature/`. 43 tests.
- **¿Cómo se despliega?** Push a `vps`, merge en `/opt/apps/orvex`, backup SQLite y `docker compose up --build -d`.

---

## 8. Sugerencia final

Cuando el instructor pida algo, sigue este orden mental:

1. **Endpoint?** → `routes/api.php`.
2. **Lógica?** → controlador correspondiente en `app/Http/Controllers/Api/`.
3. **Datos?** → modelo en `app/Models/` + migración en `database/migrations/`.
4. **Pantalla?** → componente en `frontend/src/components/` o vista en `App.tsx`.
5. **Infra?** → `compose.yaml`, `nginx.conf`, `Dockerfile`.

Con esa secuencia siempre respondes “dónde está” antes de “cómo funciona”.
