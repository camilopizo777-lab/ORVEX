<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><title>{{ $asunto }}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="max-width:600px;margin:0 auto;padding:24px">
<div style="background:#dc2626;border-radius:12px 12px 0 0;padding:18px;color:#fff"><h1 style="margin:0;font-size:20px">ALERTA ORVEX</h1></div>
<div style="background:#fff;border-radius:0 0 12px 12px;padding:22px">
<h2 style="margin:0 0 12px;font-size:17px">{{ $asunto }}</h2>
<ul style="line-height:1.7;color:#374151">
@foreach($detalles as $detalle)<li>{{ $detalle }}</li>@endforeach
</ul>
<p style="font-size:12px;color:#9ca3af">Generado automáticamente por el sistema de observabilidad de ORVEX.</p>
</div>
</div>
</body>
</html>
