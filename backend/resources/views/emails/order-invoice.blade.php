<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Factura ORVEX</title>
</head>
<body style="margin:0;padding:0;background:#f5ecd8;font-family:Arial,sans-serif;color:#1f2937;">
    <div style="max-width:600px;margin:0 auto;padding:28px;">
        <div style="background:#fffdf8;border:1px solid rgb(180 134 40 / 25%);border-radius:16px;padding:26px;">
            <p style="color:#a77c00;font-weight:bold;letter-spacing:2px;font-size:12px;">ORVEX · MARKETPLACE B2B</p>
            <h1 style="font-size:22px;margin:8px 0;">Tu factura está lista</h1>
            <p style="font-size:14px;line-height:1.6;">
                Hola {{ $datos['buyer']['name'] ?? '' }}, tu pago fue aprobado y adjuntamos la factura
                <strong>{{ $datos['receipt_number'] ?? '' }}</strong> correspondiente al pedido
                <strong>{{ $datos['order_number'] ?? '' }}</strong>.
            </p>
            <p style="font-size:13px;color:#6b7280;">
                Total pagado: <strong style="color:#a77c00;">{{ $datos['currency'] ?? '' }} {{ $datos['total'] ?? '' }}</strong>
            </p>
            <p style="font-size:13px;color:#6b7280;">
                Puedes seguir la ruta de tu pedido desde el mapa en tu cuenta ORVEX. Gracias por comprar con nosotros.
            </p>
        </div>
        <p style="text-align:center;color:#9ca3af;font-size:11px;margin-top:16px;">
            Comprobante comercial no fiscal · ORVEX · orvex.proyectoscampus.top
        </p>
    </div>
</body>
</html>
