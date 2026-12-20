<?php

use App\Services\PaymentService;
use App\Services\SeatHoldService;
use Illuminate\Support\Facades\Schedule;

Schedule::call(fn () => app(SeatHoldService::class)->releaseExpired())->everyMinute()->name('release-expired-holds')->withoutOverlapping();
Schedule::call(fn () => app(PaymentService::class)->reconcilePending())->everyMinute()->name('reconcile-mpesa')->withoutOverlapping();
