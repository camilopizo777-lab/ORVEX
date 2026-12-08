<?php

namespace App\Mail;

use Illuminate\Support\Facades\Http;
use Symfony\Component\Mailer\Envelope;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\TransportInterface;
use Symfony\Component\Mime\Email;
use Symfony\Component\Mime\RawMessage;

/**
 * Transporte de correo que envía por la API HTTPS de Resend.
 * Evita depender de puertos SMTP salientes (bloqueados en algunos VPS).
 */
class ResendTransport implements TransportInterface
{
    public function __construct(private readonly string $apiKey)
    {
    }

    public function send(RawMessage $message, ?Envelope $envelope = null): SentMessage
    {
        $email = $message instanceof Email
            ? $message
            : Email::fromRawMessage($message);

        $subjectHeader = $email->getHeaders()->get('Subject');
        $subject = $subjectHeader?->getBodyAsString() ?? '(sin asunto)';

        $from = $email->getFrom()[0]?->getAddress() ?? config('mail.from.address');
        $recipients = [];

        foreach ($envelope?->getRecipients() ?? $email->getTo() as $recipient) {
            $recipients[] = $recipient->getAddress();
        }

        $response = Http::withToken($this->apiKey)
            ->timeout(30)
            ->post('https://api.resend.com/emails', [
                'from' => $from,
                'to' => $recipients,
                'subject' => $subject,
                'html' => $email->getHtmlBody() ?: nl2br(e($email->getTextBody() ?? '')),
            ]);

        if ($response->failed()) {
            throw new \RuntimeException(
                'Resend rechazó el correo: '.$response->status().' '.$response->body()
            );
        }

        return new SentMessage($message, $envelope ?? $this->createEnvelope($email));
    }

    public function __toString(): string
    {
        return 'resend://api.resend.com';
    }

    private function createEnvelope(Email $email): Envelope
    {
        $sender = $email->getFrom()[0] ?? null;

        return new Envelope(
            $sender,
            array_merge($email->getTo(), $email->getCc(), $email->getBcc())
        );
    }
}
