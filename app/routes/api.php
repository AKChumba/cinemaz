<?php

use App\Http\Controllers\Api;
use Illuminate\Support\Facades\Route;

// Safaricom callback: secret path segment + server-side STK query verification in the service.
Route::post('/mpesa/callback/{token}', [Api\MpesaCallbackController::class, 'handle'])->middleware('throttle:120,1');

// Public read APIs (also used by the web app for live seat availability).
Route::get('/showtimes/{showtime}/seats', [Api\SeatMapController::class, 'show']);
Route::get('/movies', [Api\CatalogController::class, 'movies']);
Route::get('/movies/{movie:slug}', [Api\CatalogController::class, 'movie']);

// Token-authenticated (Keycloak JWT) endpoints for future Android / iOS apps.
Route::middleware('kc.jwt')->prefix('v1')->group(function () {
    Route::get('/me', fn (\Illuminate\Http\Request $r) => $r->user());
    Route::get('/bookings', [Api\CatalogController::class, 'myBookings']);
});
