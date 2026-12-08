<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class SystemAlertMail extends Mailable
{
    use Queueable;

    public function __construct(
        public readonly string $asunto,
        public readonly array $detalles,
    ) {
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->asunto);
    }

    public function content(): Content
    {
        return new Content(view: 'emails.system-alert', with: [
            'asunto' => $this->asunto,
            'detalles' => $this->detalles,
        ]);
    }
}
