<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureApprovedB2B
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user?->role === 'b2b_customer' && $user->approval_status !== 'approved') {
            return response()->json([
                'message' => 'Tu solicitud mayorista está en validación. Podrás operar cuando ORVEX apruebe tu tienda.',
                'kyb_pending' => $user->approval_status === 'pending',
            ], 403);
        }

        return $next($request);
    }
}
