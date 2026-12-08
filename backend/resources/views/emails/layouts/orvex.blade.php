<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title', 'Notificación ORVEX')</title>
</head>
<body style="margin:0;padding:24px 12px;background:#F5F2EB;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
        <tr><td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E7E5E4;border-radius:16px;overflow:hidden;">
                <tr><td style="padding:22px 28px;background:#111827;">
                    <span style="display:inline-block;padding:7px 10px;border:1px solid #D97706;border-radius:999px;color:#FBBF24;font-size:11px;font-weight:700;letter-spacing:2px;">ORVEX · B2B2C</span>
                </td></tr>
                <tr><td style="padding:28px;">
                    @yield('content')
                    @hasSection('cta')
                        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 16px;">
                            <tr><td bgcolor="#D97706" style="border-radius:10px;">
                                <a href="@yield('cta_url')" style="display:inline-block;padding:14px 28px;border-radius:10px;background-color:#D97706;color:#FFFFFF;font-weight:700;text-decoration:none;">@yield('cta')</a>
                            </td></tr>
                        </table>
                    @endif
                    <p style="margin:18px 0 0;color:#78716C;font-size:12px;line-height:1.6;">
                        Si el botón no funciona, copia y pega este enlace:<br>
                        <a href="@yield('fallback_url')" style="color:#B45309;word-break:break-all;">@yield('fallback_url')</a>
                    </p>
                </td></tr>
                <tr><td style="padding:16px 28px;background:#FAF8F5;border-top:1px solid #E7E5E4;color:#78716C;font-size:11px;line-height:1.5;">
                    Mensaje enviado por ORVEX. Si no reconoces esta actividad, puedes ignorar este correo.
                </td></tr>
            </table>
        </td></tr>
    </table>
</body>
</html>
