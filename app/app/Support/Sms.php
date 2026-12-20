<?php

namespace App\Support;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/** SMS sender. `log` driver for dev; `africastalking` for production (credentials via env). */
class Sms
{
    public function send(string $to, string $message): void
    {
        if (config('cinema.sms_driver') !== 'africastalking') {
            Log::info("[SMS to {$to}] {$message}");
            return;
        }
        Http::asForm()->withHeaders(['apiKey' => config('services.africastalking.key'), 'Accept' => 'application/json'])
            ->post('https://api.africastalking.com/version1/messaging', [
                'username' => config('services.africastalking.username'), 'to' => '+'.ltrim($to, '+'),
                'message' => $message, 'from' => config('services.africastalking.sender'),
            ])->throw();
    }
}
