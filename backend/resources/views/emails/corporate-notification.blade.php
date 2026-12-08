@extends('emails.layouts.orvex')

@section('title', $title)

@section('content')
    <p style="margin:0 0 8px;color:#B45309;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">{{ $eyebrow }}</p>
    <h1 style="margin:0 0 12px;color:#111827;font-size:24px;line-height:1.25;">{{ $title }}</h1>
    <p style="margin:0;color:#44403C;font-size:15px;line-height:1.7;">{{ $intro }}</p>
    @if (count($summary) > 0)
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;background:#FAF8F5;border:1px solid #E7E5E4;border-radius:12px;">
            @foreach ($summary as $label => $value)
                <tr>
                    <td style="padding:10px 14px;color:#78716C;font-size:12px;border-bottom:1px solid #E7E5E4;">{{ $label }}</td>
                    <td align="right" style="padding:10px 14px;color:#111827;font-size:13px;font-weight:700;border-bottom:1px solid #E7E5E4;">{{ $value }}</td>
                </tr>
            @endforeach
        </table>
    @endif
@endsection

@section('cta', $buttonLabel)
@section('cta_url', $buttonUrl)
@section('fallback_url', $fallbackUrl)
