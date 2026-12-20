<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\MovieController;
use Illuminate\Support\Facades\Route;

Route::get('/', [HomeController::class, 'index'])->name('home');
Route::get('/posters/{slug}.svg', [App\Http\Controllers\PosterController::class, 'show']);
Route::get('/movies/{movie:slug}', [MovieController::class, 'show'])->name('movies.show');
Route::get('/showtimes/{showtime}/seats', [BookingController::class, 'seats'])->name('seats');

// Keycloak SSO
Route::get('/login', [AuthController::class, 'redirect'])->name('login');
Route::get('/register', [AuthController::class, 'register'])->name('register');
Route::get('/auth/keycloak/callback', [AuthController::class, 'callback']);
Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

Route::middleware('auth')->group(function () {
    Route::post('/showtimes/{showtime}/hold', [BookingController::class, 'hold'])->name('hold');
    Route::get('/checkout', [BookingController::class, 'checkout'])->name('checkout');
    Route::post('/checkout/promo', [BookingController::class, 'promo']);
    Route::post('/checkout/pay', [BookingController::class, 'pay']);
    Route::get('/bookings/{reference}/resume', [BookingController::class, 'resume'])->name('booking.resume');
    Route::get('/bookings/{reference}/status', [BookingController::class, 'status']);
    Route::get('/tickets/{reference}', [BookingController::class, 'ticket'])->name('ticket');
    Route::get('/my-bookings', [BookingController::class, 'mine'])->name('bookings.mine');
});

require __DIR__.'/admin.php';
