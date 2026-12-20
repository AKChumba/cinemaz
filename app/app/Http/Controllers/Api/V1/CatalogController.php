<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Location;
use App\Models\Movie;
use App\Services\Catalog;
use Illuminate\Http\Request;

/** Public, read-only. Locations are chosen explicitly with ?loc=1,2 (no session on mobile). */
class CatalogController extends Controller
{
    private function loc(Request $r): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', explode(',', (string) $r->query('loc'))))));

        return array_values(array_intersect($ids, Location::where('is_active', true)->pluck('id')->all()));
    }

    public function locations()
    {
        return Location::where('is_active', true)->orderBy('name')->get(['id', 'name', 'city', 'address', 'phone']);
    }

    public function home(Request $r, Catalog $catalog)
    {
        $times = $catalog->nextTimes($this->loc($r));

        return [
            'now_showing' => Movie::where('status', 'now_showing')->orderByDesc('score')->get()->map(fn ($m) => array_merge($m->toArray(), ['next' => $times->get($m->id)]))->values(),
            'coming_soon' => Movie::where('status', 'coming_soon')->orderBy('release_date')->get(),
        ];
    }

    public function movie(Request $r, Movie $movie, Catalog $catalog)
    {
        abort_if($movie->status === 'archived', 404);

        return ['movie' => $movie, 'days' => $catalog->days($movie, $this->loc($r))];
    }
}
