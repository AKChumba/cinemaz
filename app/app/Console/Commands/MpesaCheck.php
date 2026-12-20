<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;

class MpesaCheck extends Command
{
    protected $signature = 'mpesa:check';
    protected $description = 'Verify Daraja configuration and credentials (OAuth token) without moving any money';

    public function handle(): int
    {
        $c = config('services.mpesa');
        $missing = collect(['key' => 'MPESA_CONSUMER_KEY', 'secret' => 'MPESA_CONSUMER_SECRET', 'passkey' => 'MPESA_PASSKEY', 'shortcode' => 'MPESA_SHORTCODE', 'callback_token' => 'MPESA_CALLBACK_TOKEN'])
            ->filter(fn ($env, $k) => empty($c[$k]))->values();
        if ($missing->isNotEmpty()) { $this->error('Missing in .env: '.$missing->join(', ')); return self::FAILURE; }

        $base = $c['env'] === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
        $this->line("Environment : {$c['env']} ({$base})");
        $this->line("Shortcode   : {$c['shortcode']}");

        $url = (string) $c['callback_url'];
        $https = str_starts_with($url, 'https://') && ! str_contains($url, 'localhost');
        $this->line('Callback URL: '.$url.'/<secret>  '.($https ? '[public https ok]' : '[NOT reachable by Safaricom: use a public https tunnel]'));

        $r = Http::withBasicAuth($c['key'], $c['secret'])->timeout(20)->get($base.'/oauth/v1/generate', ['grant_type' => 'client_credentials']);
        if (! $r->successful() || ! $r->json('access_token')) {
            $this->error('OAuth failed ('.$r->status().'). Check the consumer key/secret belong to the same environment.');
            return self::FAILURE;
        }
        $this->info('OAuth token obtained (expires in '.$r->json('expires_in').'s). Credentials are valid.');

        return $https ? self::SUCCESS : self::FAILURE;
    }
}
