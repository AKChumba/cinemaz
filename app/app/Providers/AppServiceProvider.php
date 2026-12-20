<?php

namespace App\Providers;

use App\Payments\DarajaGateway;
use App\Payments\PaymentGateway;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;
use SocialiteProviders\Manager\SocialiteWasCalled;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Card gateway can later be selected here (or per-request) without touching booking code.
        $this->app->bind(PaymentGateway::class, DarajaGateway::class);
    }

    public function boot(): void
    {
        Vite::prefetch(concurrency: 3);
        Event::listen(SocialiteWasCalled::class, \SocialiteProviders\Keycloak\KeycloakExtendSocialite::class.'@handle');
    }
}
