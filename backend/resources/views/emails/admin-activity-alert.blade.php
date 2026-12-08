<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>ORVEX · {{ $titulo }}</title>
</head>
<body style="margin:0;padding:24px;background:#f8f3e9;font-family:Arial,sans-serif;color:#0f172a;">
    <table role="presentation" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fffaf4;border:1px solid #e6dec8;border-radius:16px;">
        <tr><td style="padding:24px 28px 8px;">
            <p style="margin:0;font-size:12px;font-weight:bold;letter-spacing:2px;color:#b48642;">ORVEX · CENTRO DE OPERACIONES</p>
            <h1 style="margin:8px 0 4px;font-size:21px;color:#0f172a;">{{ $titulo }}</h1>
            <p style="margin:0;color:#334155;font-size:14px;">Referencia: <strong style="color:#b48642;">{{ $referencia }}</strong></p>
        </td></tr>
        <tr><td style="padding:14px 28px;">
            <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#ffffff;border:1px solid #eae4d7;border-radius:12px;">
                @foreach ($detalles as $etiqueta => $valor)
                    <tr><td style="padding:9px 12px;border-bottom:1px solid #eae4d7;font-size:12px;color:#64748b;">{{ $etiqueta }}</td>
                        <td style="padding:9px 12px;border-bottom:1px solid #eae4d7;font-size:13px;color:#1f2937;font-weight:bold;text-align:right;">{{ $valor }}</td></tr>
                @endforeach
            </table>
        </td></tr>
        <tr><td style="padding:0 28px 24px;">
            <p style="margin:0;color:#64748b;font-size:12px;">Revisa el detalle en el panel de administración de ORVEX.</p>
        </td></tr>
    </table>
</body>
</html>
