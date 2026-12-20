<?php

namespace App\Http\Controllers;

use App\Models\Movie;
use App\Models\Showtime;
use Inertia\Inertia;

class HomeController extends Controller
{
    public function index()
    {
        // Soonest bookable day per movie, so every poster can show real times.
        $times = Showtime::where('status', 'scheduled')->where('starts_at', '>', now()->addMinutes(10))->where('starts_at', '<', now()->addDays(4))
            ->withCount(['seats as left' => fn ($q) => $q->where('status', 'available')])->orderBy('starts_at')->get()->groupBy('movie_id')
            ->map(function ($g) {
                $day = $g->first()->starts_at->toDateString();
                $d = $g->first()->starts_at;
                return ['label' => $d->isToday() ? 'Today' : ($d->isTomorrow() ? 'Tomorrow' : $d->format('D j M')),
                    'times' => $g->filter(fn ($s) => $s->starts_at->toDateString() === $day)->take(6)->map(fn ($s) => ['id' => $s->id, 'time' => $s->starts_at->format('g:ia'), 'left' => $s->left])->values()];
            });
        $shape = fn ($m) => array_merge($m->toArray(), ['next' => $times->get($m->id)]);

        return Inertia::render('Home', [
            'nowShowing' => Movie::where('status', 'now_showing')->orderByDesc('score')->get()->map($shape),
            'comingSoon' => Movie::where('status', 'coming_soon')->orderBy('release_date')->get(),
        ]);
    }
}
