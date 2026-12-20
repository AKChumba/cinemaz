<?php

namespace App\Support;

use App\Models\Location;
use Illuminate\Http\Request;

/**
 * Which locations the visitor is browsing. Any number can be selected; an empty list means "all".
 * Chosen with ?loc=1,3 and remembered in the session so it follows the visitor between pages.
 */
class LocationFilter
{
    /** @return int[] */
    public static function ids(Request $request): array
    {
        if ($request->query->has('loc')) {
            $ids = array_values(array_unique(array_filter(array_map('intval', explode(',', (string) $request->query('loc'))))));
            $request->session()->put('loc', $ids);
        }
        $chosen = (array) $request->session()->get('loc', []);

        return array_values(array_intersect($chosen, Location::where('is_active', true)->pluck('id')->all()));
    }

    /** Restrict a Showtime query to the chosen locations (no-op when none chosen). */
    public static function apply($query, array $ids)
    {
        return $ids ? $query->whereHas('hall', fn ($q) => $q->whereIn('location_id', $ids)) : $query;
    }
}
