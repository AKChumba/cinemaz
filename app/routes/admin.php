<?php

use App\Http\Controllers\Admin;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'role:manager,cashier,inspector'])->prefix('admin')->group(function () {
    Route::get('/', Admin\HomeController::class);

    Route::middleware('role:manager')->group(function () {
        Route::get('/dashboard', [Admin\DashboardController::class, 'index']);
        Route::get('/reports', [Admin\DashboardController::class, 'reports']);
        Route::get('/movies/tmdb-search', [Admin\MovieController::class, 'tmdbSearch']);
        Route::post('/movies/import', [Admin\MovieController::class, 'import']);
        Route::resource('movies', Admin\MovieController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::resource('promos', Admin\PromoController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::resource('showtimes', Admin\ShowtimeController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::resource('locations', Admin\LocationController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::get('/halls', [Admin\HallController::class, 'index']);
        Route::post('/halls', [Admin\HallController::class, 'store']);
        Route::put('/halls/{hall}', [Admin\HallController::class, 'update']);
        Route::put('/halls/{hall}/seats', [Admin\HallController::class, 'seats']);
        Route::get('/staff', [Admin\StaffController::class, 'index']);
        Route::put('/staff/{user}/location', [Admin\StaffController::class, 'location']);
        Route::post('/bookings/{booking}/cancel', [Admin\BookingAdminController::class, 'cancel']);
    });

    Route::middleware('role:manager,cashier')->group(function () {
        Route::get('/bookings', [Admin\BookingAdminController::class, 'index']);
        Route::get('/counter', [Admin\CounterController::class, 'index']);
        Route::get('/counter/{showtime}', [Admin\CounterController::class, 'show']);
        Route::post('/counter/{showtime}/sell', [Admin\CounterController::class, 'sell']);
    });

    Route::middleware('role:manager,inspector')->group(function () {
        Route::get('/scanner', [Admin\ScannerController::class, 'index']);
        Route::post('/scan', [Admin\ScannerController::class, 'scan']);
    });
});
