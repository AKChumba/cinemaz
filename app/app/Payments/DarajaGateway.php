<?php

namespace App\Payments;

use App\Models\Payment;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class DarajaGateway implements PaymentGateway
{
    private function base(): string
    {
        return config('services.mpesa.env') === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
    }

    private function token(): string
    {
        if (! config('services.mpesa.key') || ! config('services.mpesa.secret') || ! config('services.mpesa.passkey')) {
            throw new PaymentException('M-Pesa payments are not configured yet. Please pay at the counter.');
        }
        return Cache::remember('daraja_token', 3000, function () {
            $r = Http::withBasicAuth(config('services.mpesa.key'), config('services.mpesa.secret'))
                ->get($this->base().'/oauth/v1/generate', ['grant_type' => 'client_credentials'])->throw();
            return $r->json('access_token');
        });
    }

    private function auth(): array
    {
        $ts = now('Africa/Nairobi')->format('YmdHis');
        $pw = base64_encode(config('services.mpesa.shortcode').config('services.mpesa.passkey').$ts);
        return ['BusinessShortCode' => config('services.mpesa.shortcode'), 'Password' => $pw, 'Timestamp' => $ts];
    }

    public function initiate(Payment $payment, string $reference): void
    {
        $res = Http::withToken($this->token())->post($this->base().'/mpesa/stkpush/v1/processrequest', $this->auth() + [
            'TransactionType' => 'CustomerPayBillOnline',
            'Amount' => $payment->amount,
            'PartyA' => $payment->phone,
            'PartyB' => config('services.mpesa.shortcode'),
            'PhoneNumber' => $payment->phone,
            'CallBackURL' => rtrim(config('services.mpesa.callback_url'), '/').'/'.config('services.mpesa.callback_token'),
            'AccountReference' => $reference,
            'TransactionDesc' => 'Rupas Cinemaz tickets',
        ]);
        if (! $res->successful() || $res->json('ResponseCode') !== '0') {
            $payment->update(['status' => 'failed', 'result_desc' => $res->json('errorMessage') ?? $res->json('ResponseDescription') ?? 'STK push rejected']);
            throw new PaymentException('Could not send the M-Pesa prompt. Check the number and try again.');
        }
        $payment->update([
            'merchant_request_id' => $res->json('MerchantRequestID'),
            'checkout_request_id' => $res->json('CheckoutRequestID'),
        ]);
    }

    public function query(Payment $payment): array
    {
        $res = Http::withToken($this->token())->post($this->base().'/mpesa/stkpushquery/v1/query',
            $this->auth() + ['CheckoutRequestID' => $payment->checkout_request_id]);
        if (! $res->successful() || $res->json('ResultCode') === null) {
            return ['status' => 'pending', 'code' => null, 'desc' => $res->json('errorMessage'), 'amount' => null]; // still processing
        }
        $code = (int) $res->json('ResultCode');
        if ($code === 4999) {                    // "transaction is still under processing": not a final result
            return ['status' => 'pending', 'code' => $code, 'desc' => $res->json('ResultDesc'), 'amount' => null];
        }
        $status = match (true) { $code === 0 => 'succeeded', $code === 1032 => 'cancelled', default => 'failed' };

        return ['status' => $status, 'code' => $code, 'desc' => $res->json('ResultDesc'), 'amount' => null];
    }

    public static function normalizePhone(string $raw): ?string
    {
        $d = preg_replace('/\D+/', '', $raw);
        if (preg_match('/^0([71]\d{8})$/', $d, $m)) return '254'.$m[1];
        if (preg_match('/^254([71]\d{8})$/', $d, $m)) return '254'.$m[1];
        if (preg_match('/^([71]\d{8})$/', $d, $m)) return '254'.$m[1];
        return null;
    }
}
