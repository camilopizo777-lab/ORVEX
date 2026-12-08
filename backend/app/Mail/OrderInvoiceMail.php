<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderInvoiceMail extends Mailable
{
    use Queueable, SerializesModels;

    /** @param array<string, mixed> $datos */
    public function __construct(
        public readonly array $datos,
        public readonly string $pdfContenido,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Tu factura ORVEX '.($this->datos['receipt_number'] ?? ''));
    }

    public function content(): Content
    {
        return new Content(view: 'emails.order-invoice', with: ['datos' => $this->datos]);
    }

    /** @return array<int, Attachment> */
    public function attachments(): array
    {
        return [
            Attachment::fromData(
                fn (): string => $this->pdfContenido,
                ($this->datos['receipt_number'] ?? 'factura-orvex').'.pdf'
            )->withMime('application/pdf'),
        ];
    }
}
