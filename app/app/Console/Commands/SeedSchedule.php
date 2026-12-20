<?php

namespace App\Console\Commands;

use App\Models\Hall;
use App\Models\Location;
use App\Models\Movie;
use App\Models\Seat;
use App\Models\Showtime;
use App\Models\ShowtimeSeat;
use Illuminate\Console\Command;

/** Creates starter halls (with seat maps) and a rolling schedule of showtimes with per-seat rows. Safe to re-run: existing halls and times are kept. */
class SeedSchedule extends Command
{
    protected $signature = 'cinemaz:seed-schedule {--location=eldoret : Location slug} {--days=14 : Days ahead to schedule}';

    protected $description = 'Create starter halls and upcoming showtimes (no demo users or fake sales)';

    // name, screen type, rows, seats per row, aisle after seat N, VIP rows, standard price, vip price
    private const HALLS = [
        ['Hall 1 · Premier', '2D', 9, 14, 7, 2, 500, 800],
        ['Hall 2 · 3D', '3D', 8, 12, 6, 2, 700, 1000],
        ['Hall 3 · Lounge', '2D', 6, 10, 5, 6, 600, 1500],
    ];

    public function handle(): int
    {
        $loc = Location::where('slug', $this->option('location'))->first();
        if (! $loc) { $this->error('Unknown location.'); return self::FAILURE; }
        $movies = Movie::where('status', 'now_showing')->get();
        if ($movies->isEmpty()) { $this->error('No now-showing movies. Run the TMDB import first.'); return self::FAILURE; }

        $created = 0;
        foreach (self::HALLS as $hi => [$name, $type, $rows, $per, $aisle, $vip, $std, $vipPrice]) {
            $hall = Hall::firstOrCreate(['location_id' => $loc->id, 'name' => $name], ['screen_type' => $type]);
            if (! $hall->seats()->exists()) {
                $batch = [];
                for ($i = 0; $i < $rows; $i++) for ($n = 1; $n <= $per; $n++) {
                    $batch[] = ['hall_id' => $hall->id, 'row_label' => chr(65 + $i), 'number' => $n, 'grid_col' => $n + ($n > $aisle ? 1 : 0),
                        'type' => $i >= $rows - $vip ? 'vip' : 'standard', 'is_active' => true];
                }
                Seat::insert($batch);
            }
            $seats = $hall->seats()->get();

            for ($d = 0; $d < (int) $this->option('days'); $d++) {
                foreach (['10:30', '13:30', '16:30', '19:30'] as $si => $slot) {
                    $start = now()->startOfDay()->addDays($d)->setTimeFromTimeString($slot);
                    if ($start->isPast() || Showtime::where('hall_id', $hall->id)->where('starts_at', $start)->exists()) continue;
                    $movie = $movies[($hi * 2 + $si + $d) % $movies->count()];
                    $show = Showtime::create(['movie_id' => $movie->id, 'hall_id' => $hall->id, 'starts_at' => $start,
                        'ends_at' => $start->copy()->addMinutes($movie->duration_min + 15), 'price_standard' => $std, 'price_vip' => $vipPrice]);
                    ShowtimeSeat::insert($seats->map(fn ($s) => ['showtime_id' => $show->id, 'seat_id' => $s->id, 'status' => 'available',
                        'price' => $s->type === 'vip' ? $vipPrice : $std])->all());
                    $created++;
                }
            }
        }
        $this->info("Created $created showtimes at {$loc->name}.");

        return self::SUCCESS;
    }
}
