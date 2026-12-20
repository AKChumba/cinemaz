<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PaymentService;
use Illuminate\Http\Request;

class MpesaCallbackController extends Controller
{
    public function handle(Request $request, string $token, PaymentService $payments)
    {
        abort_unless(hash_equals((string) config('services.mpesa.callback_token'), $token), 404);
        try {
            $payments->handleCallback($request->all());
        } catch (\Throwable $e) {
            report($e); // never fail the ack: the sweeper job reconciles via STK query
        }
        return response()->json(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);
    }
}
