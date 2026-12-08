# ORVEX Multitienda

![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-8.3%2B-777BB4?logo=php&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=0B0F14)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F-000000?logo=threedotjs&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-AI_Service-009688?logo=fastapi&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-ready-4169E1?logo=postgresql&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-255_passed%20%2F%201697_assertions-22c55e)

**Plataforma SaaS multitienda B2B/B2C** para operaci?n comercial de cat?logo, pedidos, pagos, despacho, storefronts white-label y anal?tica asistida por IA.

?? **Demo en vivo:** https://orvex.proyectoscampus.top/

> Repositorio de portafolio (copia sanitizada). No incluye secretos, credenciales ni datos de producci?n.

---

## Qu? problema resuelve

ORVEX unifica en una sola plataforma tres flujos comerciales que comparten infraestructura pero **mantienen reglas de negocio, datos y endpoints separados**:

### 1) Matriz B2B (abastecimiento mayorista)
- Registro/onboarding con validaci?n KYB y aprobaci?n administrativa (`b2b_customer` aprobado).
- Cat?logo mayorista con **precios por volumen** (`product_volume_prices`) y compra con **cupo/cr?dito**.
- Concurrencia segura en stock y cr?dito con transacciones DB y bloqueo pesimista (`lockForUpdate()`).
- Despacho desde matriz hacia el inventario local de la tienda (`store_inventory`) para operaci?n white-label.

### 2) Matriz B2C (venta al detal)
- Checkout de comprador final (`customer`) separado del flujo mayorista.
- Integraci?n **Wompi** con firma/validaci?n HMAC-SHA256, verificaci?n de monto/moneda y procesamiento idempotente de webhooks.
- Confirmaci?n de pago por webhook y **facturaci?n PDF as?ncrona** en Object Storage S3 (cola/worker).
- Idempotencia en facturas para evitar reemisi?n/reenv?o por reintentos.

### 3) Storefronts White-Label (`/{slug}`)
- Vitrina p?blica por tienda con branding din?mico (logo, color, identidad) y cat?logo local.
- Checkout local en moneda/configuraci?n de la tienda (`/api/stores/{slug}/orders`) con `store_orders`.
- **Tracking p?blico por token** (`tracking_token`) sin login para el comprador final.
- Panel de comisionistas con enlace de referido (`?ref=`), atribuci?n de ventas y m?tricas.

---

## Arquitectura (alto nivel)

```mermaid
flowchart LR
    U[Comprador / Admin / B2B / Comisionista] --> FE[Frontend React 18 + TS\nVite + Tailwind + Motion\nThree.js / R3F]
    FE -->|HTTPS /api + Sanctum CSRF| NX[Nginx / Reverse Proxy]
    NX --> API[Laravel 13 API\nSanctum 4 + RBAC]
    API --> DB[(PostgreSQL / SQLite)]
    API --> Q[Queue Worker\nqueue:work database]
    API --> S3[(Object Storage S3\nim?genes / PDFs / media)]
    API -->|consulta consultiva + fallback PHP| AI[FastAPI AI Service\nRAG / stock rotation]
    W[Wompi Webhooks] -->|firma HMAC verificada| API
    Q --> S3
    Q --> MAIL[Correo transaccional]
```

**Principio clave:** el servicio de IA es **consultivo** (no escribe en BD). El frontend nunca llama a FastAPI directamente; toda consulta pasa por Laravel con auth/RBAC.

---

## Decisiones de ingenier?a destacadas

- **Consistencia transaccional:** operaciones cr?ticas de stock, cr?dito, pedidos y webhooks usan `DB::transaction()` + `lockForUpdate()`.
- **Idempotencia real:** protecci?n ante reintentos/duplicados en webhooks de pago, generaci?n de facturas y flujos de confirmaci?n.
- **Pagos seguros (Wompi):** validaci?n de firma HMAC-SHA256, monto y moneda antes de confirmar estado de pago.
- **Asincron?a operativa:** facturaci?n/correos desacoplados con colas (`database` queue) y worker dedicado.
- **Frontend estricto:** TypeScript en modo estricto, contratos API centralizados en `apiFetch` (CSRF), sin `any` en los m?dulos endurecidos.
- **3D performance-aware:** personalizador 3D con carga diferida (`lazy`) y limpieza expl?cita de recursos WebGL al desmontar.
- **IA con degradaci?n elegante:** anal?tica de reposici?n/rotaci?n usa AI-service cuando est? disponible y **fallback determin?stico en PHP** cuando no.
- **Calidad verificable:** **255 tests** backend (Feature/Unit), **1,697 assertions** pasando; build frontend `tsc && vite build` en verde.

---

## Stack t?cnico

| Capa | Tecnolog?a |
|---|---|
| Backend | Laravel 13, PHP 8.3+, Sanctum 4, colas database, DomPDF |
| Frontend | React 18.3, TypeScript 5.5 (strict), Vite 5, Tailwind CSS 3, Motion |
| 3D | Three.js + `@react-three/fiber` + `@react-three/drei` |
| IA (consultiva) | FastAPI (Python), endpoint de RAG y rotaci?n de stock |
| Infra | Docker Compose, Nginx, Caddy (producci?n), Object Storage S3 compatible |
| BD | PostgreSQL (producci?n) / SQLite (dev-tests) |
| Pagos | Wompi (webhook firmado + idempotencia) |

---

## M?dulos funcionales (resumen)

- **Auth/RBAC:** roles `admin`, `b2b_customer`, `customer`, `commissioner`, `supplier/vendedor`.
- **Cat?logo y precios:** categor?as, productos, precios por pa?s/volumen, inventario matriz y por tienda.
- **Pedidos:** matriz B2B/B2C y storefront local con contratos separados.
- **Pagos:** Wompi + validaciones server-side + webhooks idempotentes.
- **Facturaci?n:** PDF en S3 + env?o por correo con reintentos seguros.
- **Storefront white-label:** branding, checkout local, tracking p?blico por token.
- **Comisionistas:** enlace referido, atribuci?n de ventas y dashboard.
- **IA:** recomendaciones/rotaci?n de stock consultivas (sin mutaci?n de datos).

---

## Levantar en local (2 pasos)

### Requisitos
- Docker + Docker Compose
- (Opcional) Node/PHP/Python si quieres ejecutar fuera de contenedores

### 1) Configurar variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Ajusta valores locales si lo necesitas (por defecto el proyecto soporta SQLite y modo demo controlado).

### 2) Levantar stack
```bash
docker compose -f compose.yaml -f compose.local.yaml up --build -d
```

Para demo controlada (solo en entorno local/QA), puedes habilitar:
```env
ORVEX_DEMO_ACCOUNTS=true
ORVEX_DEMO_CATALOG=true
```

> En producci?n mantenlas en `false`.

---

## Verificaci?n (calidad)

```bash
# Backend (Feature/Unit tests)
cd backend && php artisan test

# Frontend (typecheck + build estricto)
cd frontend && npm run build

# AI service (syntax check)
python -m py_compile ai-service/main.py
```

---

## Estructura del repositorio

```text
backend/      # Laravel 13 API, dominio, colas, tests
frontend/     # React + TS + Vite + Three.js
ai-service/   # FastAPI consultivo (RAG / analytics)
docs/         # documentaci?n t?cnica y entrega
scripts/      # utilidades de operaci?n/deploy (sanitizadas en esta copia)
compose*.yaml # orquestaci?n local/producci?n por overrides
```

---

## Nota de seguridad

Esta copia p?blica fue sanitizada para portafolio: **no incluye `.env`, llaves, tokens, dumps SQL ni credenciales**.  
Para producci?n usa secret manager/variables de entorno y sigue el checklist de `docs/ENTREGA_COMERCIAL_ORVEX.md`.
