<?php

namespace App\Http\Controllers;

use App\Models\Movie;
use App\Services\Catalog;
use App\Support\LocationFilter;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MovieController extends Controller
{
    public function show(Request $request, Movie $movie, Catalog $catalog)
    {
        return Inertia::render('Movie', ['movie' => $movie, 'days' => $catalog->days($movie, LocationFilter::ids($request))]);
    }
}
