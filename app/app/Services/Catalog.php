<?php

namespace App\Services;

use App\Models\Movie;
use App\Models\Showtime;
use App\Support\LocationFilter;
use Carbon\Carbon;
use Illuminate\Support\Collection;

/** What is playing and when. One source for the website and the mobile API. */
class Catalog
{
    /** Soonest bookable day per movie, so every poster can show real times. Keyed by movie id. */
    public function nextTimes(array $locationIds): Collection
    {
        return LocationFilter::apply(Showtime::with('hall.location:id,name')->where('status', 'scheduled'), $locationIds)
            ->where('starts_at', '>', now()->addMinutes(10))->where('starts_at', '<', now()->addDays(4))
            ->withCount(['seats as left' => fn ($q) => $q->where('status', 'available')])->orderBy('starts_at')->get()->groupBy('movie_id')
            ->map(function ($g) {
                $d = $g->first()->starts_at;
                $day = $d->toDateString();

                return ['label' => $d->isToday() ? 'Today' : ($d->isTomorrow() ? 'Tomorrow' : $d->format('D j M')),
                    'times' => $g->filter(fn ($s) => $s->starts_at->toDateString() === $day)->take(6)->map(fn ($s) => [
                        'id' => $s->id, 'time' => $s->starts_at->format('g:ia'), 'left' => $s->left, 'location' => $s->hall->location?->name])->values()];
            });
    }

    /** Showtimes for one movie over the next 8 days, grouped by day. */
    public function days(Movie $movie, array $locationIds): Collection
    {
        return LocationFilter::apply($movie->showtimes(), $locationIds)->where('status', 'scheduled')->where('starts_at', '>', now())
            ->where('starts_at', '<', now()->addDays(8)->endOfDay())
            ->with('hall:id,name,screen_type,location_id', 'hall.location:id,name,city')
            ->withCount(['seats as seats_left' => fn ($q) => $q->where('status', 'available')])
            ->orderBy('starts_at')->get()
            ->groupBy(fn ($s) => $s->starts_at->toDateString())
            ->map(fn ($g, $date) => ['date' => $date, 'label' => Carbon::parse($date)->format('D j M'), 'times' => $g->map(fn ($s) => [
                'id' => $s->id, 'time' => $s->starts_at->format('g:ia'), 'hall' => $s->hall->name, 'location' => $s->hall->location?->name ?? 'Cinemaz',
                'format' => $s->hall->screen_type, 'price' => $s->price_standard, 'vip' => $s->price_vip, 'seats_left' => $s->seats_left,
            ])->values()])->values();
    }
}
