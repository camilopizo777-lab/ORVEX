<?php

namespace App\Services;

use App\Mail\VerificationCodeMail;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use RuntimeException;

/** OTP de 6 dígitos: hash en BD, 10 min de vigencia, 5 intentos y cooldown de 60 s. */
class EmailOtpService
{
    private const ADMIN_EMAIL = 'adminorvex41@gmail.com';

    private const MINUTOS = 10;

    private const INTENTOS = 5;

    private const COOLDOWN = 60;

    public function enviar(User $usuario): void
    {
        if ($usuario->role !== 'admin' || mb_strtolower($usuario->email) !== self::ADMIN_EMAIL) {
            throw new RuntimeException('El código por correo está reservado para el administrador principal.');
        }

        if ($usuario->email_otp_sent_at && $usuario->email_otp_sent_at->diffInSeconds(now()) < self::COOLDOWN) {
            $restante = self::COOLDOWN - $usuario->email_otp_sent_at->diffInSeconds(now());
            throw new RuntimeException("Espera {$restante} segundos antes de solicitar otro código.");
        }

        $codigo = (string) random_int(100000, 999999);
        $usuario->forceFill([
            'email_otp_hash' => Hash::make($codigo),
            'email_otp_expires_at' => now()->addMinutes(self::MINUTOS),
            'email_otp_attempts' => 0,
            'email_otp_sent_at' => now(),
        ])->save();

        try {
            Mail::to($usuario->email)->send(new VerificationCodeMail($codigo, '2fa', self::MINUTOS));
        } catch (\Throwable $e) {
            throw new RuntimeException(
                'No fue posible enviar el código a tu correo. Verifica la dirección e inténtalo de nuevo.',
                0,
                $e,
            );
        }
    }

    public function verificar(User $usuario, string $codigo): bool
    {
        if ($usuario->role !== 'admin' || mb_strtolower($usuario->email) !== self::ADMIN_EMAIL) {
            return false;
        }

        if (! $usuario->email_otp_hash || ! $usuario->email_otp_expires_at) {
            return false;
        }
        if ($usuario->email_otp_expires_at->isPast() || $usuario->email_otp_attempts >= self::INTENTOS) {
            return false;
        }
        if (! preg_match('/^\d{6}$/', $codigo)) {
            return false;
        }
        if (! Hash::check($codigo, $usuario->email_otp_hash)) {
            $usuario->increment('email_otp_attempts');

            return false;
        }

        $usuario->forceFill([
            'email_otp_hash' => null,
            'email_otp_expires_at' => null,
            'email_otp_attempts' => 0,
        ])->save();

        return true;
    }
}
