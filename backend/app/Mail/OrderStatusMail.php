<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class OrderStatusMail extends Mailable
{
    use Queueable;

    public function __construct(
        public readonly string $titulo,
        public readonly string $mensaje,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->titulo);
    }

    public function content(): Content
    {
        return new Content(view: 'emails.order-status', with: [
            'titulo' => $this->titulo,
            'mensaje' => $this->mensaje,
        ]);
    }
}
