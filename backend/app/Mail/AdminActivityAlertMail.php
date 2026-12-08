<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Alerta automática al correo administrador principal de ORVEX. */
class AdminActivityAlertMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    /**
     * @param  array<string, string>  $detalles
     */
    public function __construct(
        public readonly string $tipo,
        public readonly string $referencia,
        public readonly array $detalles = [],
    ) {}

    public function envelope(): Envelope
    {
        $asunto = match ($this->tipo) {
            'cotizacion_3d' => "Nueva cotización 3D · {$this->referencia}",
            'pedido_b2b' => "Nuevo pedido mayorista por revisar · {$this->referencia}",
            'compra_b2c_movil' => "Nueva compra B2C desde App Móvil · {$this->referencia}",
            default => "Nueva compra B2C · {$this->referencia}",
        };

        return new Envelope(subject: $asunto);
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.admin-activity-alert',
            with: [
                'tipo' => $this->tipo,
                'referencia' => $this->referencia,
                'detalles' => $this->detalles,
                'titulo' => match ($this->tipo) {
                    'cotizacion_3d' => 'Nueva cotización del Estudio 3D',
                    'pedido_b2b' => 'Nuevo pedido mayorista B2B',
                    'compra_b2c_movil' => 'Nueva compra B2C desde App Móvil',
                    default => 'Nueva compra B2C al detal',
                },
            ],
        );
    }
}
