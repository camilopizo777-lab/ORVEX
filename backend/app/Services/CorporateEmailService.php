<?php

namespace App\Services;

use App\Mail\CorporateNotificationMail;
use App\Models\Store;
use App\Models\StoreComisionista;
use App\Models\StoreOrder;
use App\Models\Order;
use App\Models\User;
use App\Support\OrvexUrl;
use Illuminate\Support\Facades\Mail;
use RuntimeException;

class CorporateEmailService
{
    public function recuperarContrasena(User $user, string $token): void
    {
        $url = OrvexUrl::base().'/?reset_token='.rawurlencode($token).'&email='.rawurlencode($user->email);

        $this->send(
            $user->email,
            'ORVEX · Recupera el acceso a tu cuenta',
            'SEGURIDAD DE TU CUENTA',
            'Restablece tu contraseña',
            'Hola '.$user->name.', recibimos una solicitud para crear una nueva contraseña para tu cuenta ORVEX. Este enlace es válido durante 60 minutos.',
            ['Correo de acceso' => $user->email, 'Vigencia' => '60 minutos'],
            'Restablecer mi Contraseña',
            $url,
        );
    }

    public function comisionistaAsignado(User $user, ?Store $store, string $temporaryPassword): void
    {
        $storeName = $store?->name ?? 'ORVEX Principal';
        $url = OrvexUrl::base().($store ? '/?auth=login&store='.rawurlencode($store->slug) : '/?auth=login');
        $this->send(
            $user->email,
            'ORVEX · Fuiste seleccionado como comisionista de '.$storeName,
            'ASIGNACIÓN COMERCIAL',
            'Tu cuenta de comisionista está lista',
            'Has sido seleccionado para comisionar únicamente en '.$storeName.'. Por seguridad, cambia tu contraseña temporal al iniciar sesión.',
            [
                'Tienda asignada' => $storeName,
                'Correo de acceso' => $user->email,
                'Contraseña temporal' => $temporaryPassword,
                'Comisión' => '5.00%',
            ],
            'Ir a mi Tienda Asignada',
            $url,
        );
    }


    /** Cuenta verificada como comisionista: botǹn directo a la ǧnica tienda donde debe operar. */
    public function comisionistaVerificado(User $user, Store $store, string $temporaryPassword): void
    {
        $this->send(
            $user->email,
            'ORVEX ✅ Tu cuenta ha sido verificada para ser comisionista',
            'CUENTA VERIFICADA',
            'Ya eres comisionista de '.$store->name,
            'Tu cuenta ha sido verificada para operar como comisionista exclusivo de '.$store->name.'. Ingresa desde el enlace de abajo: solo puedes trabajar en esta tienda y ganarás 5% por cada venta atribuida.',
            [
                'Tienda asignada' => $store->name,
                'Correo de acceso' => $user->email,
                'Contraseña de acceso' => $temporaryPassword,
                'Tu código de referido' => $user->ref_code,
                'Comisión' => '5.00%',
            ],
            'Ir a mi tienda asignada',
            OrvexUrl::base().'/tienda/'.rawurlencode($store->slug).'?auth=login',
        );
    }

    public function pedidoPagado(Order|StoreOrder $order): void
    {
        $store = $order instanceof StoreOrder ? $order->store : null;
        $email = $order instanceof StoreOrder ? $order->customer_email : $order->customer?->email;
        $name = $order instanceof StoreOrder ? $order->customer_name : $order->customer?->name;
        if (! $email) {
            throw new RuntimeException('No se puede confirmar el pago: el pedido no tiene correo de cliente.');
        }

        $this->send(
            $email,
            'ORVEX · Confirmación de pedido '.$order->number,
            'PAGO CONFIRMADO',
            '¡Tu pago fue aprobado!',
            'Hola '.($name ?: 'cliente').', recibimos tu pago y tu pedido ya está confirmado.',
            [
                'Pedido' => $order->number,
                'Tienda vendedora' => $store?->name ?? 'ORVEX Oficial',
                'Total pagado' => number_format((float) $order->total, 2, ',', '.').' '.$order->currency,
                'Estado de pago' => 'Pagado',
            ],
            'Ver Estado de mi Pedido',
            OrvexUrl::base().'/?auth=login',
        );
    }

    public function comisionistaVentaPagada(User $commissioner, Order|StoreOrder $order, ?Store $store): void
    {
        $storeName = $store?->name ?? 'ORVEX Principal';
        $commission = number_format(((int) $order->commission_cents) / 100, 0, ',', '.');
        $this->send(
            $commissioner->email,
            'ORVEX · ¡Venta exitosa! Ganaste una comisión en '.$storeName,
            'VENTA PAGADA · COMISIÓN DEL 5%',
            '¡Tu venta fue un éxito, '.$commissioner->name.'!',
            'Un cliente completó una compra bajo tu asesoría en '.$storeName.'. Puedes ingresar a tu perfil para revisar el detalle y el total acumulado de tus ganancias.',
            [
                'Tienda' => $storeName,
                'Pedido' => $order->number,
                'Valor de la venta' => '$ '.number_format((float) $order->total, 0, ',', '.').' COP',
                'Porcentaje (5%)' => '5%',
                'Comisión ganada ($ COP)' => '$ '.$commission.' COP',
            ],
            'Ver Total de mis Ganancias',
            OrvexUrl::base().'/?auth=login',
        );
    }

    public function clienteBienvenida(User $user, ?Store $store = null): void
    {
        $url = OrvexUrl::base().($store ? '/tienda/'.rawurlencode($store->slug) : '/');
        $this->send(
            $user->email,
            'Bienvenido a ORVEX',
            'CUENTA VERIFICADA',
            '¡Bienvenido a ORVEX, '.$user->name.'!',
            'Tu correo ya está verificado. Explora el catálogo oficial y descubre productos para tu compra.',
            [],
            'Explorar Catálogo Oficial',
            $url,
        );
    }

    public function solicitudKyb(User $user, Store $store): void
    {
        $url = OrvexUrl::base().'/?auth=login';
        $this->send(
            $user->email,
            'ORVEX · Solicitud B2B en revisión',
            'ONBOARDING MAYORISTA',
            'Recibimos tu solicitud, '.$user->name,
            'El equipo ORVEX está validando el perfil comercial de tu tienda. Podrás consultar el estado desde tu panel mientras revisamos la información.',
            [
                'Tienda' => $store->name,
                'Etapa' => $store->business_stage ?? 'No indicada',
                'Documento' => $store->tax_id ?? 'No indicado',
                'WhatsApp' => $store->whatsapp ?? 'No indicado',
                'Ciudad y país' => trim(($store->city ?? '').', '.($store->country ?? ''), ', '),
                'Volumen mensual' => $store->monthly_volume ?? 'No indicado',
                'Canales de venta' => implode(', ', $store->sales_channels ?? []) ?: 'No indicados',
                'Red social o web' => $store->social_url ?? 'No indicada',
                'Descripción' => $store->business_description ?? 'No indicada',
            ],
            'Consultar Estado en mi Panel',
            $url,
        );
    }

    public function tiendaAprobada(User $user, Store $store): void
    {
        $url = OrvexUrl::base().'/?auth=login';
        $this->send(
            $user->email,
            '¡Tu Tienda B2B en ORVEX ha sido Aprobada!',
            'ALIADO MAYORISTA',
            '¡Tu tienda ya está activa!',
            'Tu perfil comercial fue aprobado. Ya puedes comprar lotes con tarifa de fábrica y gestionar el margen B2C de tu vitrina.',
            ['Tienda' => $store->name, 'Dirección' => OrvexUrl::base().'/tienda/'.rawurlencode($store->slug)],
            'Gestionar mi Tienda B2B',
            $url,
        );
    }

    public function tiendaRechazada(User $user, Store $store, ?string $reason): void
    {
        $url = OrvexUrl::base().'/?auth=login';
        $this->send(
            $user->email,
            'ORVEX · Actualización de tu solicitud B2B',
            'SOLICITUD ACTUALIZADA',
            'Tu solicitud requiere ajustes',
            'Por el momento no podemos activar tu tienda. Puedes consultar los detalles y comunicarte con el equipo ORVEX desde tu cuenta.',
            ['Tienda' => $store->name, 'Motivo' => $reason ?: 'No se indicó un motivo específico.'],
            'Consultar mi solicitud',
            $url,
        );
    }

    public function comisionistaInvitado(StoreComisionista $invitation): void
    {
        $url = OrvexUrl::base().'/?invite='.rawurlencode($invitation->invite_token);
        $store = $invitation->store;
        $this->send(
            $invitation->email,
            'ORVEX · Invitación comercial de '.$store->name,
            'INVITACIÓN COMERCIAL',
            'Te invitamos a crecer con '.$store->name,
            'Gana una comisión por cada venta atribuida a tu enlace personal. Revisa la invitación y activa tu cuenta de comisionista.',
            ['Tienda' => $store->name, 'Comisión pactada' => number_format((float) $invitation->commission_rate, 2).'%', 'Correo invitado' => $invitation->email],
            'Aceptar Invitación y Activar Cuenta',
            $url,
        );
    }

    /**
     * @param  array<string, string>  $summary
     */
    private function send(
        string $to,
        string $subject,
        string $eyebrow,
        string $title,
        string $intro,
        array $summary,
        string $buttonLabel,
        string $buttonUrl,
    ): void {
        Mail::to($to)->send(new CorporateNotificationMail(
            $subject,
            $eyebrow,
            $title,
            $intro,
            $summary,
            $buttonLabel,
            $buttonUrl,
            $buttonUrl,
        ));
    }
}
