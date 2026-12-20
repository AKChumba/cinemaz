<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Hall;
use App\Models\Location;
use App\Models\Seat;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class HallController extends Controller
{
    public function index()
    {
        return Inertia::render('Admin/Halls', ['locations' => Location::orderBy('name')->get(['id', 'name']), 'halls' => Hall::with('location:id,name')->withCount('seats')->orderBy('location_id')->orderBy('name')->get()->map(fn ($h) => [
            'id' => $h->id, 'name' => $h->name, 'location_id' => $h->location_id, 'location' => $h->location?->name, 'screen_type' => $h->screen_type, 'is_active' => $h->is_active, 'seats_count' => $h->seats_count,
            'seats' => $h->seats()->orderBy('row_label')->orderBy('grid_col')->get(['id', 'row_label', 'number', 'grid_col', 'type', 'is_active']),
        ])]);
    }

    /** Generates a rows x seats layout with an optional aisle and VIP back rows. */
    public function store(Request $r)
    {
        $d = $r->validate(['location_id' => 'required|exists:locations,id', 'name' => 'required|string|max:60', 'screen_type' => 'required|string|max:20', 'rows' => 'required|integer|min:1|max:26',
            'per_row' => 'required|integer|min:1|max:40', 'aisle_after' => 'nullable|integer|min:0|max:40', 'vip_rows' => 'nullable|integer|min:0|max:26']);
        DB::transaction(function () use ($d) {
            $hall = Hall::create(['location_id' => $d['location_id'], 'name' => $d['name'], 'screen_type' => $d['screen_type']]);
            $rows = [];
            for ($i = 0; $i < $d['rows']; $i++) {
                $label = chr(65 + $i); $vip = $i >= $d['rows'] - ($d['vip_rows'] ?? 0);
                for ($n = 1; $n <= $d['per_row']; $n++) {
                    $gap = ($d['aisle_after'] ?? 0) > 0 && $n > $d['aisle_after'] ? 1 : 0;
                    $rows[] = ['hall_id' => $hall->id, 'row_label' => $label, 'number' => $n, 'grid_col' => $n + $gap, 'type' => $vip ? 'vip' : 'standard', 'is_active' => true];
                }
            }
            Seat::insert($rows);
        });
        return back()->with('success', 'Hall created with seating layout.');
    }

    public function update(Request $r, Hall $hall)
    {
        $d = $r->validate(['location_id' => 'required|exists:locations,id', 'name' => 'required|string|max:60', 'screen_type' => 'required|string|max:20', 'is_active' => 'boolean']);
        $hall->update($d);
        return back()->with('success', 'Hall updated.');
    }

    /** Seat configuration: change a seat type or switch it out of service (applies to future showtimes). */
    public function seats(Request $r, Hall $hall)
    {
        $d = $r->validate(['seats' => 'required|array', 'seats.*.id' => 'required|integer', 'seats.*.type' => 'required|in:standard,vip,accessible', 'seats.*.is_active' => 'required|boolean']);
        foreach ($d['seats'] as $s) {
            Seat::where('hall_id', $hall->id)->whereKey($s['id'])->update(['type' => $s['type'], 'is_active' => $s['is_active']]);
        }
        return back()->with('success', 'Seat configuration saved. It applies to showtimes created from now on.');
    }
}
