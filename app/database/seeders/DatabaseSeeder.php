<?php

namespace Database\Seeders;

use App\Models\Hall;
use App\Models\Location;
use App\Models\Movie;
use App\Models\PromoCode;
use App\Models\Seat;
use App\Models\Showtime;
use App\Models\ShowtimeSeat;
use App\Models\User;
use App\Services\BookingService;
use App\Services\SeatHoldService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Local profiles for the demo Keycloak users (roles are re-synced from Keycloak on every login).
        foreach (['admin' => 'super_admin', 'manager' => 'manager', 'cashier' => 'cashier', 'inspector' => 'inspector', 'customer' => 'customer'] as $u => $role) {
            User::updateOrCreate(['email' => "$u@cinemaz.test"], ['name' => ucfirst($u).' Demo', 'role' => $role]);
        }

        // Demo locations (edit or replace them in Admin > Locations).
        $locations = [];
        foreach (['Eldoret' => 'Uasin Gishu Rd, Eldoret', 'Nakuru' => 'Kenyatta Ave, Nakuru', 'Kitale' => 'Kitale Town Centre'] as $city => $address) {
            $locations[$city] = Location::firstOrCreate(['slug' => Str::slug($city)], ['name' => $city, 'city' => $city, 'address' => $address, 'is_active' => true]);
        }
        User::where('email', 'cashier@cinemaz.test')->update(['location_id' => $locations['Eldoret']->id]);

        $halls = [
            ['Eldoret', 'Hall 1 · Premier', '2D', 9, 14, 7, 2], ['Eldoret', 'Hall 2 · 3D', '3D', 8, 12, 6, 2], ['Eldoret', 'Hall 3 · Lounge', '2D', 6, 10, 5, 6],
            ['Nakuru', 'Hall 1', '2D', 8, 12, 6, 2], ['Nakuru', 'Hall 2 · 3D', '3D', 7, 10, 5, 2],
            ['Kitale', 'Hall 1', '2D', 7, 10, 5, 1],
        ];
        $hallModels = [];
        foreach ($halls as [$city, $name, $type, $rows, $per, $aisle, $vip]) {
            $hall = Hall::firstOrCreate(['location_id' => $locations[$city]->id, 'name' => $name], ['screen_type' => $type]);
            if (! $hall->seats()->exists()) {
                $batch = [];
                for ($i = 0; $i < $rows; $i++) for ($n = 1; $n <= $per; $n++) {
                    $batch[] = ['hall_id' => $hall->id, 'row_label' => chr(65 + $i), 'number' => $n, 'grid_col' => $n + ($n > $aisle ? 1 : 0),
                        'type' => $i >= $rows - $vip ? 'vip' : 'standard', 'is_active' => true];
                }
                Seat::insert($batch);
            }
            $hallModels[] = $hall;
        }

        $movies = [
            ['Midnight Over Mombasa', 'Thriller', 118, '16', 8.1, 'now_showing', 'A coastal detective has one night to uncover a smuggling ring before the monsoon closes the port.'],
            ['The Last Rift', 'Sci-Fi', 136, 'PG-13', 8.4, 'now_showing', 'When the Rift Valley splits open overnight, a geologist and a pilot race to reach a signal buried beneath the escarpment.'],
            ['Safari Kings', 'Family', 96, 'PG', 7.6, 'now_showing', 'Two lion cubs, one runaway balloon and a very long way home across the Mara.'],
            ['Nairobi Nights', 'Drama', 124, '16', 7.9, 'now_showing', 'Four strangers, one matatu, and the city that rearranges all of their lives in a single evening.'],
            ['Iron Horizon', 'Action', 129, '16', 7.2, 'now_showing', 'A retired railway engineer is forced back for one last run across the continent with a cargo nobody can name.'],
            ['Laugh Track', 'Comedy', 104, 'PG-13', 7.0, 'now_showing', 'A stand-up comic loses his voice the day before the biggest show of his career.'],
            ['Moonlit Highlands', 'Romance', 112, 'PG', 7.7, 'coming_soon', 'Two tea-estate families, one wedding, and a secret older than the plantation.'],
            ['Dust & Thunder', 'Western', 131, '16', 8.0, 'coming_soon', 'A drought-struck town hires the one gunman nobody trusts.'],
            ['Orbit Kids', 'Animation', 92, 'G', 7.8, 'coming_soon', 'The smallest crew on the space station saves the day, one cartwheel at a time.'],
        ];
        $tmdb = app(\App\Services\TmdbService::class);
        if ($tmdb->enabled()) {                      // real posters, backdrops, trailers and cast
            foreach ($tmdb->nowPlaying(8) as $id) $tmdb->import($id, 'now_showing');
            foreach ($tmdb->upcoming(5) as $id) $tmdb->import($id, 'coming_soon');
        }
        if (! Movie::exists()) foreach ($movies as [$title, $genre, $min, $age, $score, $status, $syn]) {
            $slug = Str::slug($title);
            Movie::updateOrCreate(['slug' => $slug], [
                'title' => $title, 'genre' => $genre, 'duration_min' => $min, 'age_rating' => $age, 'score' => $score, 'status' => $status, 'synopsis' => $syn,
                'language' => 'English', 'poster_url' => "/posters/$slug.svg", 'backdrop_url' => "/posters/$slug.svg", 'release_date' => now()->addDays($status === 'coming_soon' ? 21 : -10),
            ]);
        }

        foreach ([['WELCOME10', 'Welcome offer', 'percent', 10, 0], ['STUDENT100', 'Student Tuesday', 'fixed', 100, 500], ['FAMILY20', 'Family weekend', 'percent', 20, 1500]] as [$code, $name, $type, $val, $min]) {
            PromoCode::firstOrCreate(['code' => $code], ['name' => $name, 'type' => $type, 'value' => $val, 'min_amount' => $min, 'is_active' => true]);
        }

        if (Showtime::exists()) return;
        $this->seedShowtimes($hallModels);
        $this->seedSales();
    }

    private function seedShowtimes(array $halls): void
    {
        $now = Movie::where('status', 'now_showing')->get();
        $slots = ['10:30', '13:30', '16:30', '19:30'];
        for ($d = -6; $d <= 7; $d++) {
            foreach ($halls as $hi => $hall) {
                foreach ($slots as $si => $slot) {
                    $movie = $now[($hi * 2 + $si + $d + 20) % $now->count()];
                    $start = now()->startOfDay()->addDays($d)->setTimeFromTimeString($slot);
                    [$std, $vip] = $hall->screen_type === '3D' ? [700, 1000] : ($hall->name === 'Hall 3 · Lounge' ? [600, 1500] : [500, 800]);
                    $show = Showtime::create(['movie_id' => $movie->id, 'hall_id' => $hall->id, 'starts_at' => $start, 'ends_at' => $start->copy()->addMinutes($movie->duration_min + 15),
                        'price_standard' => $std, 'price_vip' => $vip]);
                    ShowtimeSeat::insert($hall->seats()->get()->map(fn ($s) => ['showtime_id' => $show->id, 'seat_id' => $s->id, 'status' => 'available',
                        'price' => $s->type === 'vip' ? $vip : $std])->all());
                }
            }
        }
    }

    private function seedSales(): void
    {
        $cashier = User::where('role', 'cashier')->first();
        $holds = app(SeatHoldService::class); $bookings = app(BookingService::class);
        mt_srand(42);
        foreach (Showtime::where('starts_at', '<', now()->addDays(3))->get() as $show) {
            $fill = $show->starts_at->isPast() ? mt_rand(25, 85) : mt_rand(5, 50);
            $ids = ShowtimeSeat::where('showtime_id', $show->id)->pluck('id')->shuffle()->take((int) (count($show->seats()->pluck('id')) * $fill / 100));
            foreach ($ids->chunk(3) as $chunk) {
                $token = $holds->hold($show->id, $chunk->all());
                $b = $bookings->cashSale($token, $show->id, ['name' => fake()->name(), 'phone' => '07'.mt_rand(10000000, 29999999)], null, $cashier);
                $paid = $show->starts_at->copy()->subHours(mt_rand(1, 30));
                $b->update(['paid_at' => min($paid, now()), 'channel' => mt_rand(0, 100) < 55 ? 'online' : 'counter', 'payment_method' => mt_rand(0, 100) < 80 ? 'mpesa' : 'cash']);
            }
        }
    }
}
