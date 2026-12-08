<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class CorporateNotificationMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    /**
     * @param  array<string, string>  $summary
     */
    public function __construct(
        public readonly string $subjectLine,
        public readonly string $eyebrow,
        public readonly string $title,
        public readonly string $intro,
        public readonly array $summary,
        public readonly string $buttonLabel,
        public readonly string $buttonUrl,
        public readonly string $fallbackUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->subjectLine);
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.corporate-notification',
            text: 'emails.corporate-notification-text',
            with: [
                'eyebrow' => $this->eyebrow,
                'title' => $this->title,
                'intro' => $this->intro,
                'summary' => $this->summary,
                'buttonLabel' => $this->buttonLabel,
                'buttonUrl' => $this->buttonUrl,
                'fallbackUrl' => $this->fallbackUrl,
            ],
        );
    }
}
