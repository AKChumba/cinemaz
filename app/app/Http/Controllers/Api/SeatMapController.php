<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Showtime;
use App\Services\SeatHoldService;

class SeatMapController extends Controller
{
    public static function payload(Showtime $showtime, ?string $myToken = null): array
    {
        app(SeatHoldService::class)->releaseExpired();
        $seats = $showtime->seats()->with('seat')->get()->map(fn ($s) => [
            'id' => $s->id, 'row' => $s->seat->row_label, 'number' => $s->seat->number, 'col' => $s->seat->grid_col,
            'type' => $s->seat->type, 'price' => $s->price,
            'status' => $s->status === 'sold' ? 'sold'
                : ($s->status === 'held' ? ($myToken && $s->hold_token === $myToken ? 'mine' : 'held') : 'available'),
        ])->sortBy([['row', 'asc'], ['col', 'asc']])->values();

        return ['seats' => $seats, 'cols' => (int) $seats->max('col')];
    }

    public function show(Showtime $showtime)
    {
        return response()->json(self::payload($showtime, session('hold_token')));
    }
}
