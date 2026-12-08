@extends('emails.layouts.orvex')

@section('title', 'ORVEX · Código de verificación')

@section('content')
    <p style="margin:0 0 8px;color:#B45309;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">
        {{ $proposito === '2fa' ? 'ORVEX · SEGURIDAD' : 'VERIFICACIÓN DE CORREO' }}
    </p>
    <h1 style="margin:0 0 12px;color:#111827;font-size:24px;line-height:1.25;">
        {{ $proposito === '2fa' ? 'Código de seguridad para iniciar sesión' : 'Verifica tu correo electrónico' }}
    </h1>
    <p style="margin:0;color:#44403C;font-size:15px;line-height:1.7;">
        {{ $proposito === '2fa' ? 'Ingresa este código de un solo uso para completar el acceso seguro a tu cuenta ORVEX.' : 'Usa este código de 6 dígitos para verificar y activar tu cuenta ORVEX.' }}
    </p>
    <div style="margin:22px 0;padding:20px;background:#FAF8F5;border:1px solid #E7E5E4;border-radius:12px;text-align:center;">
        <span style="color:#111827;font-size:32px;font-weight:700;letter-spacing:10px;">{{ $codigo }}</span>
    </div>
    <p style="margin:0;color:#78716C;font-size:12px;">Este código vence en {{ $minutos }} minutos. Nunca lo compartas con nadie.</p>
@endsection

@section('fallback_url', \App\Support\OrvexUrl::base().'/')
