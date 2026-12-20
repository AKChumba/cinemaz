<?php

namespace App\Http\Controllers;

use App\Models\Movie;
use App\Services\Catalog;
use App\Support\LocationFilter;
use Illuminate\Http\Request;
use Inertia\Inertia;

class HomeController extends Controller
{
    public function index(Request $request, Catalog $catalog)
    {
        $times = $catalog->nextTimes(LocationFilter::ids($request));
        $shape = fn ($m) => array_merge($m->toArray(), ['next' => $times->get($m->id)]);

        return Inertia::render('Home', [
            'nowShowing' => Movie::where('status', 'now_showing')->orderByDesc('score')->get()->map($shape),
            'comingSoon' => Movie::where('status', 'coming_soon')->orderBy('release_date')->get(),
        ]);
    }
}
