<?php

namespace App\Http\Controllers;

use App\Models\Movie;
use App\Support\LocationFilter;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MovieController extends Controller
{
    public function show(Request $request, Movie $movie)
    {
        $showtimes = LocationFilter::apply($movie->showtimes(), LocationFilter::ids($request))->where('status', 'scheduled')->where('starts_at', '>', now())
            ->where('starts_at', '<', now()->addDays(8)->endOfDay())
            ->with('hall:id,name,screen_type,location_id', 'hall.location:id,name,city')->withCount(['seats as seats_left' => fn ($q) => $q->where('status', 'available')])
            ->orderBy('starts_at')->get()
            ->groupBy(fn ($s) => $s->starts_at->toDateString())
            ->map(fn ($g, $date) => ['date' => $date, 'label' => \Carbon\Carbon::parse($date)->format('D j M'), 'times' => $g->map(fn ($s) => [
                'id' => $s->id, 'time' => $s->starts_at->format('g:ia'), 'hall' => $s->hall->name, 'location' => $s->hall->location?->name ?? 'Cinemaz', 'format' => $s->hall->screen_type,
                'price' => $s->price_standard, 'vip' => $s->price_vip, 'seats_left' => $s->seats_left,
            ])->values()])->values();

        return Inertia::render('Movie', ['movie' => $movie, 'days' => $showtimes]);
    }
}
