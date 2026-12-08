<?php

use App\Http\Controllers\Api\AdminCommissionerController;
use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AdminInventoryController;
use App\Http\Controllers\Api\AdminOrderController;
use App\Http\Controllers\Api\AiContextController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CampaignController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CommissionerDashboardController;
use App\Http\Controllers\Api\CreditController;
use App\Http\Controllers\Api\CustomerAddressController;
use App\Http\Controllers\Api\DataDeletionRequestController;
use App\Http\Controllers\Api\EmailVerificationController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\LocalPaymentController;
use App\Http\Controllers\Api\MediaProxyController;
use App\Http\Controllers\Api\N99EnviosWebhookController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ObservabilityController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PricingSettingsController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\PublicStoreController;
use App\Http\Controllers\Api\QuoteRequestController;
use App\Http\Controllers\Api\ReceiptController;
use App\Http\Controllers\Api\ReturnRequestController;
use App\Http\Controllers\Api\SavedListController;
use App\Http\Controllers\Api\SavedPaymentMethodController;
use App\Http\Controllers\Api\ShippingController;
use App\Http\Controllers\Api\SiteSettingsController;
use App\Http\Controllers\Api\StoreBrandingController;
use App\Http\Controllers\Api\StoreCampaignController;
use App\Http\Controllers\Api\StoreCategoryController;
use App\Http\Controllers\Api\StoreCommissionerController;
use App\Http\Controllers\Api\StoreController;
use App\Http\Controllers\Api\StoreCustomerOrderController;
use App\Http\Controllers\Api\StoreInventoryImageController;
use App\Http\Controllers\Api\StoreOrderTrackingController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Controllers\Api\VolumePriceController;
use App\Http\Controllers\Api\WompiController;
use App\Http\Controllers\Api\WompiWebhookController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| 1. AutenticaciÃ³n & Ciclo de SesiÃ³n (Sanctum)
|--------------------------------------------------------------------------
*/
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:3,1');
    Route::post('/verify-2fa', [EmailVerificationController::class, 'verify2fa'])->middleware('throttle:5,1');
    Route::post('/2fa/challenge', [EmailVerificationController::class, 'challenge2fa'])->middleware('throttle:5,1');
    Route::post('/2fa/resend', [EmailVerificationController::class, 'resend2fa'])->middleware('throttle:2,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:30,1');
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/change-password', [AuthController::class, 'changePassword']);
    });
});
Route::get('/invitations/{token}', [StoreCommissionerController::class, 'show'])->middleware('throttle:30,1');

/*
|--------------------------------------------------------------------------
| Routes - Two Factor
*/
Route::middleware('auth:sanctum')->prefix('auth/2fa')->group(function () {
    Route::get('/status', [TwoFactorController::class, 'status']);
    Route::post('/setup', [TwoFactorController::class, 'setup']);
    Route::post('/confirm', [TwoFactorController::class, 'confirm'])->middleware('throttle:10,1');
    Route::post('/disable', [TwoFactorController::class, 'disable'])->middleware('throttle:10,1');
});

/*
|--------------------------------------------------------------------------
| 2. Rutas PÃºblicas: CatÃ¡logo Central, Tiendas B2B & Webhooks
|--------------------------------------------------------------------------
*/
Route::get('/public-stores', [PublicStoreController::class, 'index']);
Route::get('/public/stores', [PublicStoreController::class, 'index']);
Route::get('/public/commissioner', [PublicStoreController::class, 'commissioner'])->middleware('throttle:60,1');
Route::get('/public/commissioners', [PublicStoreController::class, 'commissioners'])->middleware('throttle:60,1');
Route::get('/public/products', [StoreController::class, 'index']);
Route::get('/public/categories', [StoreController::class, 'publicCategories']);
Route::get('/public/banners', [CampaignController::class, 'index']);
Route::post('/public/data-deletion-requests', [DataDeletionRequestController::class, 'store'])->middleware('throttle:3,1');
Route::get('/public/stores/{slug}', [StoreController::class, 'show']);
Route::get('/products/{product}/stores', [PublicStoreController::class, 'productosTiendas'])->middleware('throttle:60,1');
Route::get('/products', [StoreController::class, 'index']);
Route::get('/campaigns', [CampaignController::class, 'index']);
Route::get('/health', [HealthController::class, 'show']);
Route::get('/shipping/municipalities', [ShippingController::class, 'municipalities']);
Route::post('/shipping/quote', [ShippingController::class, 'quote']);
Route::get('/payment-methods', [StoreCustomerOrderController::class, 'publicPaymentMethods']);
Route::get('/settings', [SiteSettingsController::class, 'show']);
// Sesión opcional: el guard sanctum distingue al visitante del usuario autenticado.
Route::get('/ai/context', [AiContextController::class, 'show'])->middleware('throttle:60,1');
Route::get('/media/{path}', [MediaProxyController::class, 'show'])->where('path', '.*');
Route::get('/stores/orders/track/{token}', [StoreOrderTrackingController::class, 'show']);
Route::get('/stores/{slug}', [StoreController::class, 'show']);
Route::post('/stores/{slug}/orders', [StoreCustomerOrderController::class, 'store'])
    ->middleware(['throttle:10,1', 'idempotency:store_order']);
Route::get('/user', [AuthController::class, 'me'])->middleware('auth:sanctum');
Route::get('/profile', [ProfileController::class, 'show'])->middleware('auth:sanctum');
Route::get('/store-orders/mine', [StoreCustomerOrderController::class, 'mineForCustomer'])->middleware('auth:sanctum');
Route::put('/profile', [ProfileController::class, 'update'])->middleware('auth:sanctum');
Route::post('/profile/photo', [ProfileController::class, 'uploadPhoto'])->middleware('auth:sanctum');
Route::get('/addresses', [CustomerAddressController::class, 'index'])->middleware('auth:sanctum');
Route::post('/addresses', [CustomerAddressController::class, 'store'])->middleware('auth:sanctum');
Route::put('/addresses/{address}', [CustomerAddressController::class, 'update'])->middleware('auth:sanctum');
Route::delete('/addresses/{address}', [CustomerAddressController::class, 'destroy'])->middleware('auth:sanctum');
Route::patch('/addresses/{address}/default', [CustomerAddressController::class, 'setDefault'])->middleware('auth:sanctum');
Route::get('/credit/mine', [CreditController::class, 'mine'])->middleware(['auth:sanctum', 'approved.b2b']);
Route::get('/saved-payment-methods', [SavedPaymentMethodController::class, 'index'])->middleware('auth:sanctum');
Route::post('/saved-payment-methods', [SavedPaymentMethodController::class, 'store'])->middleware('auth:sanctum');
Route::delete('/saved-payment-methods/{method}', [SavedPaymentMethodController::class, 'destroy'])->middleware('auth:sanctum');

// Webhook de pasarelas de pago (validado por firma; limitado para evitar abuso)
Route::post('/webhooks/wompi', [WompiWebhookController::class, 'webhook'])
    ->middleware('throttle:120,1');
Route::post('/payments/wompi/webhook', [WompiWebhookController::class, 'webhook'])
    ->middleware('throttle:120,1');
Route::get('/payments/wompi/verify/{reference}', [WompiWebhookController::class, 'verify'])
    ->middleware('throttle:60,1');
Route::post('/wompi/verify', [WompiWebhookController::class, 'verifyTransaction'])
    ->middleware('throttle:60,1');
Route::post('/webhooks/99envios', [N99EnviosWebhookController::class, 'handle'])
    ->middleware('throttle:120,1');

/*
|--------------------------------------------------------------------------
| 3. Rutas Autenticadas (Clientes B2B, Comisionistas, DueÃ±os de Tienda)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {

    // Contrato API MÃ³vil v1 (Dart/Flutter Ready)
    Route::prefix('v1')->middleware(['role:b2b_customer', 'approved.b2b'])->group(function () {
        Route::post('/cart', [CartController::class, 'validateCart']);
        Route::post('/cart/quote', [CartController::class, 'quote']);
        Route::post('/checkout', [OrderController::class, 'store']);
    });

    // Portal Comisionista (MÃ©tricas aisladas por tienda)
    Route::get('/commissioner/dashboard', [CommissionerDashboardController::class, 'show'])
        ->middleware('role:commissioner');
    Route::get('/commissioner/stores/{slug}/dashboard', [CommissionerDashboardController::class, 'show'])
        ->middleware('role:commissioner');

    // GestiÃ³n de Tienda Propia (Cliente B2B dueÃ±o)
    Route::middleware(['role:b2b_customer', 'approved.b2b'])->prefix('stores/mine')->group(function () {
        Route::get('/commissioners', [StoreCommissionerController::class, 'mine']);
        Route::post('/commissioner', [StoreCommissionerController::class, 'assignMine'])->middleware('throttle:5,1');
        Route::post('/commissioners/invitations', [StoreCommissionerController::class, 'inviteMine'])->middleware('throttle:10,1');
        Route::delete('/commissioners/{invitation}', [StoreCommissionerController::class, 'revokeMine']);
        Route::get('/orders', [StoreCustomerOrderController::class, 'mine']);
        Route::get('/inventory', [StoreCustomerOrderController::class, 'inventory']);
        Route::get('/summary', [StoreCustomerOrderController::class, 'summary']);
        Route::patch('/orders/{order}', [StoreCustomerOrderController::class, 'updateStatus']);
        Route::put('/inventory/{product}/prices', [StoreCustomerOrderController::class, 'updatePrices']);
        Route::get('/payment-methods', [StoreCustomerOrderController::class, 'paymentMethods']);
        Route::put('/payment-methods', [StoreCustomerOrderController::class, 'savePaymentMethods']);
        Route::post('/inventory/{product}/image', [StoreInventoryImageController::class, 'store']);
        Route::put('/inventory/{product}/category', [StoreCustomerOrderController::class, 'updateCategory']);

        // CategorÃ­as propias de la tienda B2B (CRUD aislado por tienda).
        Route::get('/categories', [StoreCategoryController::class, 'index']);
        Route::post('/categories', [StoreCategoryController::class, 'store']);
        Route::put('/categories/{category}', [StoreCategoryController::class, 'update']);
        Route::delete('/categories/{category}', [StoreCategoryController::class, 'destroy']);

        // Identidad visual y carrusel propios de la tienda B2B.
        Route::get('/settings', [StoreBrandingController::class, 'show']);
        Route::put('/settings', [StoreBrandingController::class, 'update']);
        Route::post('/settings/logo', [StoreBrandingController::class, 'uploadLogo']);
        Route::delete('/settings/logo', [StoreBrandingController::class, 'removeLogo']);
        Route::get('/campaigns', [StoreCampaignController::class, 'index']);
        Route::post('/campaigns', [StoreCampaignController::class, 'store']);
        Route::put('/campaigns/{campaign}', [StoreCampaignController::class, 'update']);
        Route::delete('/campaigns/{campaign}', [StoreCampaignController::class, 'destroy']);
    });

    // Compras Mayoristas B2B
    Route::middleware(['role:b2b_customer,customer', 'approved.b2b'])->group(function () {
        Route::post('/orders', [OrderController::class, 'store'])->middleware('idempotency:matrix_order');
        Route::post('/orders/{order}/wompi/checkout', [WompiController::class, 'checkout']);
        Route::patch('/orders/{order}/cancel', [OrderController::class, 'cancel']);
        Route::post('/orders/{order}/local-payment/checkout', [LocalPaymentController::class, 'checkout']);
        Route::post('/orders/{order}/local-payment/confirm', [LocalPaymentController::class, 'confirmar']);
        Route::get('/orders/{order}/wompi/status', [WompiController::class, 'status']);
        Route::get('/orders/mine', [OrderController::class, 'mine']);
        Route::get('/orders/{order}/tracking', [OrderController::class, 'tracking']);
        Route::get('/orders/{order}/receipt', [ReceiptController::class, 'showBuyer']);

        // Cotizaciones & NegociaciÃ³n
        Route::post('/quotes', [QuoteRequestController::class, 'store']);
        Route::get('/quotes/mine', [QuoteRequestController::class, 'mine']);
        Route::patch('/quotes/{quote}/response', [QuoteRequestController::class, 'updateMine']);

        // Devoluciones
        Route::get('/returns/mine', [ReturnRequestController::class, 'mine']);
        Route::post('/returns', [ReturnRequestController::class, 'store']);

        // Listas Guardadas (Recompra rÃ¡pida)
        Route::get('/saved-lists', [SavedListController::class, 'index']);
        Route::post('/saved-lists', [SavedListController::class, 'store']);
        Route::put('/saved-lists/{list}', [SavedListController::class, 'update']);
        Route::delete('/saved-lists/{list}', [SavedListController::class, 'destroy']);
    });

    // Notificaciones de Actividad
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::delete('/notifications/purge-read', [NotificationController::class, 'purgeRead']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'read']);

    // Precios por volumen
    Route::get('/products/{product}/volume-prices', [VolumePriceController::class, 'show']);
});

// Storefront pÃºblico por slug: branding y campaÃ±as publicadas sin autenticaciÃ³n.
// Se registra DESPUÃ‰S de /stores/mine/* para que la ruta literal "mine" no sea
// capturada por el parÃ¡metro {slug}.
Route::get('/stores/{slug}/settings', [StoreBrandingController::class, 'publicShow']);
Route::get('/stores/{slug}/campaigns', [StoreCampaignController::class, 'publicIndex']);

/*
|--------------------------------------------------------------------------
| 4. Panel de AdministraciÃ³n Central (RBAC: role:admin)
|--------------------------------------------------------------------------
*/
Route::prefix('admin')
    ->middleware(['auth:sanctum', 'role:admin', 'log.admin.activity'])
    ->group(function () {
        // MÃ©tricas e Indicadores
        Route::get('/dashboard', [AdminDashboardController::class, 'show']);
        Route::get('/activity', [AdminDashboardController::class, 'activity']);
        Route::get('/analytics/stock-rotation', [AdminDashboardController::class, 'stockRotation']);

        // PersonalizaciÃ³n white-label del sitio
        Route::get('/settings', [SiteSettingsController::class, 'adminShow']);
        Route::put('/settings', [SiteSettingsController::class, 'update']);
        Route::post('/settings/logo', [SiteSettingsController::class, 'uploadLogo']);

        Route::get('/observabilidad', [ObservabilityController::class, 'show']);

        // Cupones, envÃ­o e impuestos
        Route::get('/pricing', [PricingSettingsController::class, 'index']);
        Route::post('/pricing/coupons', [PricingSettingsController::class, 'saveCoupon']);
        Route::delete('/pricing/coupons/{coupon}', [PricingSettingsController::class, 'deleteCoupon']);
        Route::post('/pricing/rates', [PricingSettingsController::class, 'saveRate']);
        Route::delete('/pricing/rates/{rate}', [PricingSettingsController::class, 'deleteRate']);

        // GestiÃ³n de CampaÃ±as y Banners
        Route::get('/campaigns', [CampaignController::class, 'adminIndex']);
        Route::post('/campaigns', [CampaignController::class, 'store']);
        Route::put('/campaigns/{campaign}', [CampaignController::class, 'update']);
        Route::delete('/campaigns/{campaign}', [CampaignController::class, 'destroy']);

        // GestiÃ³n de Comisionistas y Asignaciones
        Route::get('/commissioners', [AdminCommissionerController::class, 'index']);
        Route::post('/commissioners', [AdminCommissionerController::class, 'store']);
        Route::delete('/commissioners/{user}', [AdminCommissionerController::class, 'revokePrincipal']);

        // Control de Pedidos Mayoristas & Comprobantes
        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::get('/orders/despacho', [AdminOrderController::class, 'dispatchIndex']);
        Route::post('/orders/generate-guide', [ShippingController::class, 'generateGuide']);
        Route::patch('/orders/{order}/despachar', [AdminOrderController::class, 'dispatch']);
        Route::patch('/orders/{order}/entregar', [AdminOrderController::class, 'deliver']);
        Route::patch('/orders/{order}/confirm', [AdminOrderController::class, 'confirm']);
        Route::patch('/orders/{order}/reject', [AdminOrderController::class, 'reject']);
        Route::get('/orders/{order}/receipt', [ReceiptController::class, 'showAdmin']);

        // Cotizaciones B2B
        Route::get('/quotes', [QuoteRequestController::class, 'adminIndex']);
        Route::patch('/quotes/{quote}', [QuoteRequestController::class, 'adminUpdate']);

        // Devoluciones Posventa
        Route::get('/returns', [ReturnRequestController::class, 'adminIndex']);
        Route::patch('/returns/{return}', [ReturnRequestController::class, 'adminUpdate']);

        // Inventario Central, CatÃ¡logo y Precios Multimoneda
        Route::post('/products', [ProductController::class, 'store']);
        Route::post('/categories', [StoreController::class, 'createCategory']);
        Route::post('/products/{product}/image', [ProductController::class, 'updateImage']);
        Route::post('/products/{product}/restock', [AdminInventoryController::class, 'restock']);
        Route::put('/products/{product}/prices', [AdminInventoryController::class, 'updatePrices']);
        Route::get('/products/{product}/history', [AdminInventoryController::class, 'history']);
        Route::put('/products/{product}/volume-prices', [VolumePriceController::class, 'replace']);

        // MÃ©todos de Pago Oficiales de ORVEX
        Route::match(['get', 'put'], '/payment-methods', [StoreCustomerOrderController::class, 'platformPaymentMethods']);

        // Cartera B2B: cupos y abonos
        Route::get('/credit', [CreditController::class, 'adminIndex']);
        Route::put('/credit/{user}/limit', [CreditController::class, 'updateLimit']);
        Route::post('/credit/{user}/payments', [CreditController::class, 'registerPayment']);

        // Solicitudes de Registro de Clientes B2B
        Route::get('/requests', [AuthController::class, 'requests']);
        Route::patch('/requests/{user}/approve', [AuthController::class, 'approve']);
        Route::patch('/requests/{user}/reject', [AuthController::class, 'reject']);
        Route::get('/store-commissioners', [StoreCommissionerController::class, 'adminIndex']);
        Route::post('/store-commissioners/invitations', [StoreCommissionerController::class, 'adminInvite'])->middleware('throttle:10,1');
        Route::delete('/store-commissioners/{invitation}', [StoreCommissionerController::class, 'adminRevoke']);
    });

Route::post('/invitations/{token}/accept', [StoreCommissionerController::class, 'accept'])
    ->middleware('throttle:10,1');

// TC-API-*: fallback JSON para rutas API inexistentes (sin HTML, sin stacktrace).
Route::fallback(fn () => response()->json(['message' => 'Recurso no encontrado.'], 404));
