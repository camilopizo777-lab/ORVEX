<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Correo ORVEX con código OTP de 6 dígitos (diseño crema/dorado). */
class VerificationCodeMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(
        public readonly string $codigo,
        public readonly string $proposito = 'verificacion',
        public readonly int $minutos = 10,
    ) {}

    public function envelope(): Envelope
    {
        $hora = now()->setTimezone('America/Bogota')->format('H:i:s');

        return new Envelope(
            subject: $this->proposito === '2fa'
                ? 'ORVEX Seguridad · Código de acceso · '.$hora
                : 'Verifica tu correo ORVEX',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.verification-code',
            with: [
                'codigo' => $this->codigo,
                'proposito' => $this->proposito,
                'minutos' => $this->minutos,
            ],
        );
    }
}
