<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Store;
use App\Models\User;
use App\Services\EmailOtpService;
use App\Services\CorporateEmailService;
use App\Services\TotpService;
use App\Services\UserDataService;
use App\Support\PhoneNormalizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Controlador de Autenticación y Gestión de Solicitudes B2B.
 *
 * Administra el registro de prospectos B2B, autenticación mediante tokens Sanctum,
 * validación de permisos por rol, cambio de contraseña obligatoria (comisionistas)
 * y el flujo de aprobación/rechazo administrativo de cuentas mayoristas.
 */
class AuthController extends Controller
{
    /**
     * Registra una nueva solicitud de cuenta de cliente mayorista B2B.
     * La cuenta se crea en estado 'pending' a la espera de revisión por el administrador.
     *
     * @param  Request  $request  [name, email, password, password_confirmation, country, phone]
     * @return JsonResponse 201 con payload del usuario e instrucción de espera.
     */
    public function register(Request $request): JsonResponse
    {
        $reglasEmail = app()->environment('testing')
            ? ['required', 'email', 'max:255', 'unique:users,email']
            : ['required', 'email:rfc,dns', 'max:255', 'unique:users,email'];
        // Honeypot anti-bots: los bots rellenan campos ocultos.
        if ($request->filled('website_url')) {
            throw ValidationException::withMessages(['website_url' => ['Registro no permitido.']]);
        }
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => $reglasEmail,
            'password' => [
                'required', 'string', 'min:8', 'confirmed',
                'regex:/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/',
            ],
            'website_url' => ['nullable', 'string', 'max:255'],
            'country' => ['nullable', 'string', 'max:80', Rule::in(['Colombia', 'Venezuela', 'Ecuador', 'Panamá'])],
            'phone' => ['nullable', 'string', 'max:40', 'required_if:account_type,b2b'],
            'dial_code' => ['nullable', 'string', 'max:8'],
            'account_type' => ['nullable', Rule::in(['b2b', 'customer', 'commissioner'])],
            'partner_store_slug' => ['nullable', 'string', 'max:80', 'exists:stores,slug'],
            'store_name' => ['required_if:account_type,b2b', 'nullable', 'string', 'max:120'],
            'business_stage' => ['required_if:account_type,b2b', 'nullable', Rule::in(['company_established', 'active_store', 'launching'])],
            'tax_id' => ['required_if:account_type,b2b', 'nullable', 'string', 'max:80'],
            'city' => ['required_if:account_type,b2b', 'nullable', 'string', 'max:120'],
            'sales_channels' => ['required_if:account_type,b2b', 'array', 'min:1'],
            'sales_channels.*' => [Rule::in(['Tienda física', 'Instagram / TikTok', 'WhatsApp Business', 'E-commerce propio', 'Fuerza de comisionistas'])],
            'monthly_volume' => ['required_if:account_type,b2b', 'nullable', Rule::in(['12-50', '50-200', '200+'])],
            'social_url' => ['nullable', 'url', 'max:2048'],
            'business_description' => ['nullable', 'string', 'max:1000'],
        ]);

        $validated['country'] ??= 'Colombia';
        $validated['email'] = mb_strtolower($validated['email']);
        $accountType = $validated['account_type'] ?? 'customer';
        $esOrdinario = $accountType === 'customer';
        if ($accountType === 'commissioner') {
            throw ValidationException::withMessages([
                'account_type' => ['Acepta tu invitación comercial desde el enlace recibido por correo.'],
            ]);
        }

        // Sticky partner lock: solo tiendas activas cuyo dueño B2B esté aprobado.
        $tiendaReferida = null;
        if ($esOrdinario && ! empty($validated['partner_store_slug'])) {
            $tiendaReferida = Store::query()
                ->where('slug', $validated['partner_store_slug'])
                ->where('status', 'active')
                ->whereHas('owner', fn ($q) => $q->where('role', 'b2b_customer')->where('approval_status', 'approved'))
                ->first();
            if (! $tiendaReferida) {
                throw ValidationException::withMessages([
                    'partner_store_slug' => ['La tienda aliada no está disponible.'],
                ]);
            }
        }

        $telefono = filled($validated['phone'] ?? null)
            ? PhoneNormalizer::normalizar($validated['phone'], $validated['country'])
            : null;
        if ($accountType === 'b2b' && ! $telefono) {
            throw ValidationException::withMessages([
                'phone' => ['El número de teléfono no es válido para el país seleccionado.'],
            ]);
        }
        if ($telefono && User::query()->where('phone', $telefono)->exists()) {
            throw ValidationException::withMessages([
                'phone' => ['Este número de teléfono ya está registrado.'],
            ]);
        }

        [$user, $store] = DB::transaction(function () use ($validated, $accountType, $telefono, $tiendaReferida): array {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'country' => $validated['country'],
                'phone' => $telefono,
                'role' => match ($accountType) {
                    'customer' => 'customer',
                    'commissioner' => 'commissioner',
                    default => 'b2b_customer',
                },
                'referred_store_id' => $tiendaReferida?->id,
                'approval_status' => $accountType === 'b2b' ? 'pending' : 'approved',
                'email_verified_at' => $accountType === 'customer' ? now() : null,
                'two_factor_forced' => false,
                'is_demo' => false,
            ]);
            if ($accountType === 'customer') {
                $user->forceFill(['email_verified_at' => now()])->save();
            }

            $store = null;
            if ($accountType === 'b2b') {
                $baseSlug = Str::slug($validated['store_name']) ?: 'tienda';
                $storeSlug = $baseSlug;
                while (Store::query()->where('slug', $storeSlug)->exists()) {
                    $storeSlug = $baseSlug.'-'.Str::lower(Str::random(5));
                }
                $store = Store::query()->create([
                    'owner_user_id' => $user->id,
                    'name' => $validated['store_name'],
                    'slug' => $storeSlug,
                    'status' => 'pending',
                    'approval_status' => 'pending',
                    'business_stage' => $validated['business_stage'],
                    'tax_id' => $validated['tax_id'],
                    'whatsapp' => $telefono,
                    'city' => $validated['city'],
                    'country' => $validated['country'],
                    'sales_channels' => $validated['sales_channels'],
                    'monthly_volume' => $validated['monthly_volume'],
                    'social_url' => $validated['social_url'] ?? null,
                    'business_description' => $validated['business_description'] ?? null,
                ]);
                $user->forceFill(['store_id' => $store->id])->save();
            }
            return [$user->fresh(), $store];
        });

        $emails = app(CorporateEmailService::class);
        if ($accountType === 'b2b' && $store) {
            $emails->solicitudKyb($user, $store);

            return response()->json([
                'message' => '¡Solicitud enviada! Tu ficha comercial ya está en revisión por el equipo ORVEX. Te enviamos confirmación a tu correo.',
                'requires_review' => true,
                'account_type' => $accountType,
                'store_slug' => $store->slug,
                'approval_status' => 'pending',
            ], 201);
        }

        $emails->clienteBienvenida($user, $tiendaReferida);
        $payload = app(UserDataService::class)->autenticarYPayload($user);

        return response()->json([
            'message' => 'Cuenta creada. Te damos la bienvenida a ORVEX.',
            'token' => $user->createToken('orvex-web', ['*'], now()->addDay())->plainTextToken,
            'session' => 'cookie',
            'workspace' => $payload['workspace'],
            'redirect_to' => $payload['redirect_to'],
            'user' => $payload,
        ], 201);
    }

    /**
     * Inicia sesión y emite un token de acceso personal (Sanctum).
     *
     * Acepta los campos opcionales `login_context` ('main_web' | 'storefront' | 'mobile_app')
     * y `store_slug` para determinar el origen exacto del login y aplicar las reglas de
     * acceso por rol de forma estricta y determinista.
     *
     * Reglas de contexto:
     * - admin     → solo desde 'main_web' sin store_slug
     * - b2b_customer → no desde 'mobile_app'; no puede gestionar tiendas ajenas
     * - commissioner → solo desde 'storefront' con su store_slug asignado exacto
     * - customer  → cualquier contexto; siempre redirige a '/' (nunca a subtienda)
     *
     * @param  Request  $request  [identifier|email, password, login_context, store_slug, code]
     * @return JsonResponse Token Bearer y datos del usuario autenticado con workspace y redirect_to.
     */
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'identifier' => ['nullable', 'string', 'max:180'],
            'email' => ['nullable', 'string', 'max:180'],
            'password' => ['required', 'string'],
            'store_slug' => ['nullable', 'string', 'max:120'],
            'login_context' => ['nullable', 'string', Rule::in(['main_web', 'storefront', 'mobile_app'])],
            'code' => ['nullable', 'string', 'size:6'],
        ]);

        $storeSlug = $credentials['store_slug'] ?? null;
        $loginContext = $credentials['login_context'] ?? ($storeSlug !== null ? 'storefront' : 'main_web');

        $identificador = trim((string) ($credentials['identifier'] ?? $credentials['email'] ?? ''));
        if ($identificador === '') {
            throw ValidationException::withMessages([
                'identifier' => ['Ingresa tu correo electrónico o número de teléfono.'],
            ]);
        }

        if (filter_var($identificador, FILTER_VALIDATE_EMAIL) || str_contains($identificador, '@')) {
            $user = User::where('email', $identificador)->first();
        } else {
            $telefono = PhoneNormalizer::desdeIdentificador($identificador);
            $user = $telefono ? User::where('phone', $telefono)->first() : null;
        }

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            // AI-QA-2.0: credenciales inválidas son 401 (no 422); mensaje sin detalles internos.
            return response()->json(['message' => 'Correo o contraseña incorrectos.'], 401);
        }

        $esAdminPrincipal = $user->role === 'admin'
            && Str::lower($user->email) === 'adminorvex41@gmail.com';

        // ── REGLAS DE CONTEXTO POR ROL ─────────────────────────────────────────
        match ($user->role) {
            // Administrador: solo puede ingresar desde la web principal sin slug de tienda.
            'admin' => (function () use ($loginContext, $storeSlug): void {
                if ($loginContext !== 'main_web' || $storeSlug !== null) {
                    abort(response()->json([
                        'message' => 'Las cuentas de administración solo pueden ingresar desde el portal principal web.',
                    ], 403));
                }
            })(),

            // Mayorista B2B: bloqueado en modo app móvil; no puede gestionar tiendas ajenas.
            'b2b_customer' => (function () use ($loginContext, $storeSlug, $user): void {
                if ($loginContext === 'mobile_app') {
                    abort(response()->json([
                        'message' => 'Tu cuenta es Mayorista B2B. Ingresa desde la plataforma web para gestionar tu catálogo y subtienda.',
                    ], 403));
                }
                // Si envía store_slug, debe ser el de su propia tienda.
                if ($storeSlug !== null && $user->store && $storeSlug !== $user->store->slug) {
                    abort(response()->json([
                        'message' => 'No tienes permisos de gestión sobre esta tienda.',
                    ], 403));
                }
            })(),

            // Comisionista global entra desde el portal principal; una asignación
            // a subtienda solo permite autenticación desde el storefront correspondiente.
            'commissioner' => (function () use ($loginContext, $storeSlug, $user): void {
                $assignment = $user->commissionerAssignment()->with('store')->first();
                if ($assignment && $assignment->store_id === null) {
                    if ($loginContext !== 'main_web' || $storeSlug !== null) {
                        abort(response()->json([
                            'message' => 'Los comisionistas de ORVEX Principal solo pueden ingresar desde el portal principal web.',
                        ], 403));
                    }

                    return;
                }
                if (! $assignment || $assignment->store?->status !== 'active') {
                    abort(response()->json(['message' => 'Tu cuenta no tiene una tienda B2B activa asignada.'], 403));
                }
                if ($loginContext !== 'storefront' || $storeSlug !== $assignment->store->slug) {
                    abort(response()->json([
                        'message' => 'Acceso restringido: debes iniciar sesión directamente desde el enlace de tu tienda asignada.',
                        'store_url' => '/'.$assignment->store->slug,
                    ], 403));
                }
            })(),

            // cliente (B2C ordinario): cualquier contexto es válido.
            default => null,
        };

        if ($user->role === 'b2b_customer' && $user->approval_status === 'rejected') {
            return response()->json(['message' => 'Tu solicitud de cuenta no fue aprobada.'], 403);
        }

        // Email OTP is reserved for the principal administrator account.
        if ($esAdminPrincipal) {
            try {
                app(EmailOtpService::class)->enviar($user);
            } catch (\RuntimeException $e) {
                return response()->json(['message' => $e->getMessage()], 429);
            }
            $challenge = Str::random(48);
            Cache::put('2fa:'.$challenge, $user->id, now()->addMinutes(10));

            return response()->json([
                'requires_2fa' => true,
                'message' => 'Hemos enviado un código de verificación de 6 dígitos a tu correo registrado.',
                'challenge_token' => $challenge,
                'email' => $user->email,
            ]);
        }

        if ($user->two_factor_confirmed_at && ! $user->two_factor_secret) {
            return response()->json(['message' => 'Tu verificación en dos pasos está mal configurada. Contacta al administrador.'], 422);
        }

        if ($user->two_factor_confirmed_at) {
            $code = $credentials['code'] ?? '';
            $secret = decrypt($user->two_factor_secret);
            if (! TotpService::verify($secret, $code)) {
                return response()->json([
                    'message' => 'Código de verificación incorrecto o vencido.',
                    'two_factor_required' => true,
                ], 422);
            }
        }

        // El SPA usa cookies HttpOnly (Sanctum). En peticiones same-origin
        // Chrome no envía Origin/Referer, pero apiFetch siempre envía
        // X-Requested-With: XMLHttpRequest; usarlo como marcador evita iniciar
        // sesión en clientes API con token (tests, mobile app).
        if ($request->headers->has('Origin') || $request->headers->has('Referer')
            || $request->headers->get('X-Requested-With') === 'XMLHttpRequest') {
            Auth::guard('web')->login($user);
        }

        $token = $user->createToken('orvex-web', ['*'], now()->addDay());

        $userLoaded = $user->load(['store', 'referredStore', 'commissionerAssignment.store']);
        $workspace = $this->resolverWorkspace($user);
        $redirectTo = $this->resolverRedirectTo($user, $storeSlug, $loginContext);

        return response()->json([
            'token' => $token->plainTextToken,
            'session' => 'cookie',
            'workspace' => $workspace,
            'redirect_to' => $redirectTo,
            'user' => $this->userPayload($userLoaded),
        ]);
    }

    /**
     * Retorna el perfil y estado actual del usuario autenticado por token.
     * Incluye `workspace` y `redirect_to` para restaurar sesión correctamente al recargar (F5).
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['store', 'referredStore', 'commissionerAssignment.store']);

        return response()->json([
            'workspace' => $this->resolverWorkspace($user),
            'redirect_to' => $this->resolverRedirectTo($user, null, 'main_web'),
            'user' => $this->userPayload($user),
        ]);
    }

    /**
     * Permite al usuario actualizar su contraseña temporal inicial.
     *
     * @param  Request  $request  [current_password, password, password_confirmation]
     */
    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:12', 'confirmed'],
        ]);
        $user = $request->user();
        if (! Hash::check($validated['current_password'], $user->password)) {
            return response()->json([
                'message' => 'La contraseña temporal actual no es correcta.',
                'errors' => ['current_password' => ['Verifica la contraseña actual.']],
            ], 422);
        }

        $user->forceFill([
            'password' => $validated['password'],
            'must_change_password' => false,
        ])->save();
        // AI-QA-2.0: un cambio de contraseña invalida sesiones/tokens previos.
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Contraseña actualizada. Ya puedes consultar tus comisiones.',
            'user' => $this->userPayload($user->fresh()->load(['store', 'commissionerAssignment.store'])),
        ]);
    }

    /**
     * Revoca el token actual del usuario (cierre de sesión).
     */
    public function logout(Request $request): JsonResponse
    {
        // AI-QA-2.0: revocar TODOS los tokens personales, no solo el actual.
        // Con sesión cookie Sanctum devuelve TransientToken, que no se persiste.
        $request->user()?->tokens()->delete();
        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Sesión cerrada correctamente.']);
    }

    /**
     * Lista las solicitudes pendientes de registro B2B (Solo Administrador).
     */
    public function requests(): JsonResponse
    {
        return response()->json([
            'requests' => User::query()
                ->where('role', 'b2b_customer')
                ->where('approval_status', 'pending')
                ->with('store')
                ->latest()
                ->get(['id', 'name', 'email', 'country', 'phone', 'store_id', 'email_verified_at', 'created_at'])
                ->map(fn (User $user): array => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'email_verified_at' => $user->email_verified_at?->toISOString(),
                    'phone' => $user->phone,
                    'country' => $user->country,
                    'created_at' => $user->created_at?->toISOString(),
                    'store' => $user->store ? [
                        'id' => $user->store->id,
                        'name' => $user->store->name,
                        'slug' => $user->store->slug,
                        'business_stage' => $user->store->business_stage,
                        'tax_id' => $user->store->tax_id,
                        'whatsapp' => $user->store->whatsapp,
                        'city' => $user->store->city,
                        'country' => $user->store->country,
                        'sales_channels' => $user->store->sales_channels ?? [],
                        'monthly_volume' => $user->store->monthly_volume,
                        'social_url' => $user->store->social_url,
                        'business_description' => $user->store->business_description,
                        'approval_status' => $user->store->approval_status,
                    ] : null,
                ]),
        ]);
    }

    /**
     * Aprueba la solicitud de un cliente B2B y aprovisiona su tienda multitienda automáticamente.
     *
     * @param  User  $user  Usuario prospecto a aprobar
     */
    public function approve(User $user): JsonResponse
    {
        abort_unless($user->role === 'b2b_customer', 404);

        [$approvedUser, $store] = DB::transaction(function () use ($user): array {
            $approvedUser = User::query()->lockForUpdate()->findOrFail($user->id);

            if ($approvedUser->approval_status !== 'pending') {
                abort(409, 'La solicitud ya fue procesada.');
            }

            $slugPrefix = Str::slug($approvedUser->name) ?: 'tienda';
            $store = Store::query()->firstOrCreate(
                ['owner_user_id' => $approvedUser->id],
                [
                    'name' => $approvedUser->name,
                    'slug' => $slugPrefix.'-'.$approvedUser->id,
                    'status' => 'pending',
                    'approval_status' => 'pending',
                    'country' => $approvedUser->country,
                ],
            );
            $store->forceFill([
                'status' => 'active',
                'approval_status' => 'approved',
                'rejection_reason' => null,
            ])->save();
            $approvedUser->forceFill([
                'approval_status' => 'approved',
                'store_id' => $store->id,
                'email_verified_at' => now(),
            ])->save();

            return [$approvedUser->fresh()->load('store'), $store];
        });
        app(CorporateEmailService::class)->tiendaAprobada($approvedUser, $store);

        return response()->json([
            'message' => 'Tienda aprobada y activada. Se envió la notificación al correo del titular.',
            'user' => $this->userPayload($approvedUser),
            'store' => [
                'id' => $store->id,
                'name' => $store->name,
                'slug' => $store->slug,
                'status' => $store->status,
                'url' => '/'.$store->slug,
            ],
        ]);
    }

    /**
     * Rechaza una solicitud de registro de cliente B2B.
     *
     * @param  User  $user  Usuario prospecto a rechazar
     */
    public function reject(Request $request, User $user): JsonResponse
    {
        abort_unless($user->role === 'b2b_customer', 404);

        if ($user->approval_status !== 'pending') {
            return response()->json(['message' => 'La solicitud ya fue procesada.'], 409);
        }

        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:1000']]);
        $store = $user->store;
        DB::transaction(function () use ($user, $store, $validated): void {
            $user->forceFill(['approval_status' => 'rejected'])->save();
            if ($store) {
                $store->forceFill([
                    'approval_status' => 'rejected',
                    'status' => 'rejected',
                    'rejection_reason' => $validated['reason'] ?? null,
                ])->save();
            }
        });
        if ($store) {
            app(CorporateEmailService::class)->tiendaRechazada($user, $store, $validated['reason'] ?? null);
        }

        return response()->json(['message' => 'Solicitud rechazada. Se notificó al titular por correo.']);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ], [
            'email.required' => 'El correo electrónico es obligatorio.',
            'email.email' => 'Ingresa un correo electrónico válido.',
            'email.max' => 'El correo electrónico no debe superar los 255 caracteres.',
        ]);

        $user = User::where('email', $validated['email'])->first();
        if ($user) {
            $token = Password::broker()->createToken($user);
            app(CorporateEmailService::class)->recuperarContrasena($user, $token);
        }

        return response()->json([
            'message' => 'Si el correo está registrado en ORVEX, enviamos un enlace seguro para restablecer tu contraseña. Revisa tu bandeja de entrada o Spam (válido por 60 minutos).',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'token.required' => 'El enlace de recuperación es obligatorio.',
            'token.string' => 'El enlace de recuperación no es válido.',
            'email.required' => 'El correo electrónico es obligatorio.',
            'email.email' => 'Ingresa un correo electrónico válido.',
            'email.max' => 'El correo electrónico no debe superar los 255 caracteres.',
            'password.required' => 'La nueva contraseña es obligatoria.',
            'password.string' => 'La nueva contraseña debe ser texto.',
            'password.min' => 'La nueva contraseña debe tener mínimo 8 caracteres.',
            'password.confirmed' => 'Las contraseñas no coinciden.',
        ]);

        $status = Password::broker()->reset(
            $validated,
            function (User $user, string $password): void {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'must_change_password' => false,
                ])->save();
                $user->tokens()->delete();
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return response()->json(['message' => 'Tu contraseña ha sido actualizada correctamente. Ya puedes iniciar sesión.']);
        }

        return response()->json([
            'message' => 'El enlace de recuperación es inválido o ya expiró. Solicita uno nuevo.',
        ], 422);
    }

    /**
     * Transforma el modelo User en un array seguro para transferir al cliente frontend.
     */
    private function userPayload(User $user): array
    {
        return app(UserDataService::class)->payload($user);
    }

    /**
     * Determina el workspace canónico según el rol del usuario.
     */
    private function resolverWorkspace(User $user): string
    {
        return match ($user->role) {
            'admin' => 'admin',
            'b2b_customer' => 'b2b',
            'commissioner' => 'commissioner',
            default => 'b2c',
        };
    }

    /**
     * Calcula el destino de redirección canónico post-login según rol y contexto.
     */
    private function resolverRedirectTo(User $user, ?string $storeSlug, string $loginContext): string
    {
        return match ($user->role) {
            'admin' => '/admin',
            'b2b_customer' => $user->store ? '/'.$user->store->slug : '/',
            'commissioner' => $this->resolverRedirectComisionista($user),
            default => $this->resolverRedirectB2C($user, $storeSlug, $loginContext),
        };
    }

    private function resolverRedirectComisionista(User $user): string
    {
        $assignment = $user->commissionerAssignment;
        if (! $assignment) {
            return '/';
        }

        return $assignment->store?->slug
            ? '/'.$assignment->store->slug
            : '/commissioner/dashboard';
    }

    /**
     * El comprador B2C SIEMPRE vuelve al catálogo oficial ORVEX ('/').
     * Ni la tienda referida ni el slug de la request pueden redirigirlo a
     * una subtienda: esa navegación debe ser explícita (Tiendas Oficiales
     * o URL directa).
     */
    private function resolverRedirectB2C(User $user, ?string $storeSlug, string $loginContext): string
    {
        return $loginContext === 'mobile_app' ? '/?app=b2c' : '/';
    }
}
