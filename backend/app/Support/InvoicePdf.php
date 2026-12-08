<?php

namespace App\Support;

/**
 * Genera un PDF 1.4 válido sin dependencias externas (Helvetica estándar).
 * El contenido se arma en memoria para subirlo directamente a Object Storage S3.
 */
class InvoicePdf
{
    /** @param array<string, mixed> $datos */
    public static function generate(array $datos): string
    {
        $lineas = self::contenido($datos);
        $stream = implode("\n", $lineas);

        $objetos = [
            1 => '<< /Type /Catalog /Pages 2 0 R >>',
            2 => '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            3 => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
            4 => '<< /Length '.strlen($stream).' >>'."\nstream\n".$stream."\nendstream",
            5 => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
            6 => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
        ];

        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objetos as $numero => $cuerpo) {
            $offsets[$numero] = strlen($pdf);
            $pdf .= $numero." 0 obj\n".$cuerpo."\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= 'xref'."\n0 ".count($objetos)."\n";
        for ($i = 0; $i <= count($objetos); $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i] ?? 0);
        }
        $pdf .= 'trailer'."\n<< /Size ".(count($objetos) + 1).' /Root 1 0 R >>'."\n";
        $pdf .= "startxref\n".$xref."\n%%EOF";

        return $pdf;
    }

    /**
     * @param  array<string, mixed>  $d
     * @return array<int, string>
     */
    private static function contenido(array $d): array
    {
        $lineas = [];
        $lineas[] = 'BT /F2 18 Tf 45 790 Td (ORVEX) Tj ET';
        $lineas[] = 'BT /F1 9 Tf 45 773 Td (Marketplace B2B - Factura comercial) Tj ET';
        $lineas[] = '0.85 0.68 0.22 RG 45 765 m 550 765 l S';
        $lineas[] = 'BT /F2 12 Tf 45 740 Td ('.self::esc((string) ($d['receipt_number'] ?? '')).') Tj ET';
        $lineas[] = 'BT /F1 9 Tf 45 724 Td (Pedido: '.self::esc((string) ($d['order_number'] ?? '')).') Tj ET';
        $lineas[] = 'BT /F1 9 Tf 45 711 Td (Fecha: '.self::esc((string) ($d['issued_at'] ?? '')).') Tj ET';
        $lineas[] = 'BT /F1 9 Tf 45 698 Td (Estado: '.self::esc((string) ($d['payment_status'] ?? '')).') Tj ET';

        $lineas[] = 'BT /F2 10 Tf 45 668 Td (COMPRADOR) Tj ET';
        $buyer = is_array($d['buyer'] ?? null) ? $d['buyer'] : [];
        $lineas[] = 'BT /F1 9 Tf 45 653 Td ('.self::esc((string) ($buyer['name'] ?? '')).') Tj ET';
        $lineas[] = 'BT /F1 9 Tf 45 640 Td ('.self::esc((string) ($buyer['email'] ?? '')).') Tj ET';
        $lineas[] = 'BT /F1 9 Tf 45 627 Td ('.self::esc((string) ($buyer['address'] ?? '')).' '.self::esc((string) ($buyer['city'] ?? '')).') Tj ET';

        $lineas[] = 'BT /F2 10 Tf 45 594 Td (DETALLE) Tj ET';
        $lineas[] = '0.85 0.68 0.22 RG 45 584 m 550 584 l S';
        $lineas[] = 'BT /F2 9 Tf 45 570 Td (Producto) Tj ET';
        $lineas[] = 'BT /F2 9 Tf 350 570 Td (Cant.) Tj ET';
        $lineas[] = 'BT /F2 9 Tf 420 570 Td (V. unit.) Tj ET';
        $lineas[] = 'BT /F2 9 Tf 495 570 Td (Subtotal) Tj ET';

        $y = 550;
        $items = is_array($d['items'] ?? null) ? $d['items'] : [];
        foreach ($items as $item) {
            $producto = is_array($item) ? (string) ($item['name'] ?? '') : '';
            $lineas[] = 'BT /F1 8 Tf 45 '.$y.' Td ('.self::esc(mb_substr($producto, 0, 55)).') Tj ET';
            $lineas[] = 'BT /F1 8 Tf 350 '.$y.' Td ('.self::esc((string) (is_array($item) ? ($item['quantity'] ?? '') : '')).') Tj ET';
            $lineas[] = 'BT /F1 8 Tf 420 '.$y.' Td ('.self::esc((string) (is_array($item) ? ($item['unit_price'] ?? '') : '')).') Tj ET';
            $lineas[] = 'BT /F1 8 Tf 495 '.$y.' Td ('.self::esc((string) (is_array($item) ? ($item['subtotal'] ?? '') : '')).') Tj ET';
            $y -= 16;
            if ($y < 180) {
                break;
            }
        }

        $lineas[] = '0.85 0.68 0.22 RG 45 '.($y - 6).' m 550 '.($y - 6).' l S';
        $lineas[] = 'BT /F2 11 Tf 400 '.($y - 26).' Td (TOTAL) Tj ET';
        $lineas[] = 'BT /F2 12 Tf 470 '.($y - 26).' Td ('.self::esc((string) ($d['currency'] ?? '')).' '.self::esc((string) ($d['total'] ?? '')).') Tj ET';
        $lineas[] = 'BT /F1 8 Tf 45 '.($y - 60).' Td (Comprobante comercial no fiscal. No es factura electronica DIAN.) Tj ET';
        $lineas[] = 'BT /F1 8 Tf 45 '.($y - 74).' Td (ORVEX Marketplace B2B - orvex.proyectoscampus.top) Tj ET';

        return $lineas;
    }

    private static function esc(string $texto): string
    {
        $limpio = str_replace(['\\', '(', ')', "\r", "\n"], ['\\\\', '\\(', '\\)', ' ', ' '], $texto);

        return preg_replace('/[^\x20-\x7E]/', '?', $limpio) ?? $limpio;
    }
}
