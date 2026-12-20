<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Movie;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function movies(Request $r)
    {
        return Movie::when($r->status, fn ($q, $s) => $q->where('status', $s))->where('status', '!=', 'archived')->orderBy('title')->get();
    }

    public function movie(Movie $movie)
    {
        return $movie->load(['showtimes' => fn ($q) => $q->where('starts_at', '>', now())->where('status', 'scheduled')->with('hall:id,name')->orderBy('starts_at')]);
    }

    public function myBookings(Request $r)
    {
        return Booking::where('user_id', $r->user()->id)->with('showtime.movie:id,title,poster_url')->latest()->get();
    }
}
