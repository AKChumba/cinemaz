<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind a different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->beforeEach(fn () => $this->withoutVite())
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function something()
{
    // ..
}

use App\Models\Hall;
use App\Models\Movie;
use App\Models\Seat;
use App\Models\Showtime;
use App\Models\ShowtimeSeat;
use App\Models\User;

/** A showtime with a 2x5 hall (row B is VIP). Returns [showtime, [showtime_seat ids by label]]. */
function makeShow(array $over = []): array
{
    $movie = Movie::create(['title' => 'Test Film', 'slug' => 'test-film-'.uniqid(), 'duration_min' => 100, 'status' => 'now_showing']);
    $hall = Hall::create(['name' => 'Hall T'.uniqid(), 'screen_type' => '2D']);
    foreach (['A', 'B'] as $r) for ($n = 1; $n <= 5; $n++) {
        Seat::create(['hall_id' => $hall->id, 'row_label' => $r, 'number' => $n, 'grid_col' => $n, 'type' => $r === 'B' ? 'vip' : 'standard']);
    }
    $show = Showtime::create($over + ['movie_id' => $movie->id, 'hall_id' => $hall->id, 'starts_at' => now()->addHours(3), 'ends_at' => now()->addHours(5),
        'price_standard' => 500, 'price_vip' => 800]);
    $ids = [];
    foreach ($hall->seats as $s) {
        $ids[$s->row_label.$s->number] = ShowtimeSeat::create(['showtime_id' => $show->id, 'seat_id' => $s->id, 'price' => $s->type === 'vip' ? 800 : 500])->id;
    }
    return [$show, $ids];
}

function user(string $role = 'customer'): User
{
    return User::create(['name' => ucfirst($role), 'email' => $role.uniqid().'@t.test', 'role' => $role, 'keycloak_id' => uniqid()]);
}

use App\Services\BookingService;
use App\Services\SeatHoldService;

function pendingBooking(array $labels = ['A1', 'B1'], ?string $promo = null, string $channel = 'online'): array
{
    [$show, $s] = makeShow();
    $token = app(SeatHoldService::class)->hold($show->id, array_map(fn ($l) => $s[$l], $labels));
    $b = app(BookingService::class)->createFromHold($token, $show->id, ['name' => 'Wanjiru', 'phone' => '0712345678', 'email' => 'w@t.test'], $promo, $channel, user());
    return [$b, $show, $s, $token];
}

