<?php

use App\Http\Controllers\Api;
use Illuminate\Support\Facades\Route;

// Safaricom callback: secret path segment + server-side STK query verification in the service.
Route::post('/mpesa/callback/{token}', [Api\MpesaCallbackController::class, 'handle'])->middleware('throttle:120,1');

// Used by the website for live seat availability.
Route::get('/showtimes/{showtime}/seats', [Api\SeatMapController::class, 'show']);

// Mobile app API. Browsing is public; booking needs a Keycloak access token (Authorization: Bearer).
Route::prefix('v1')->group(function () {
    Route::get('/locations', [Api\V1\CatalogController::class, 'locations']);
    Route::get('/home', [Api\V1\CatalogController::class, 'home']);
    Route::get('/movies/{movie:slug}', [Api\V1\CatalogController::class, 'movie']);

    Route::middleware(['kc.jwt', 'throttle:60,1'])->group(function () {
        Route::get('/me', fn (\Illuminate\Http\Request $r) => $r->user()->only('id', 'name', 'email', 'role'));
        Route::get('/showtimes/{showtime}/seats', [Api\V1\BookingController::class, 'seats']);
        Route::post('/showtimes/{showtime}/hold', [Api\V1\BookingController::class, 'hold']);
        Route::post('/bookings', [Api\V1\BookingController::class, 'store']);
        Route::get('/bookings', [Api\V1\BookingController::class, 'index']);
        Route::get('/bookings/{reference}', [Api\V1\BookingController::class, 'show']);
        Route::get('/bookings/{reference}/status', [Api\V1\BookingController::class, 'status']);
        Route::post('/bookings/{reference}/pay', [Api\V1\BookingController::class, 'pay']);
    });
});
