<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Hall;
use App\Models\Movie;
use App\Models\Showtime;
use App\Models\ShowtimeSeat;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ShowtimeController extends Controller
{
    public function index()
    {
        $rows = Showtime::with('movie:id,title', 'hall:id,name,location_id', 'hall.location:id,name')->withCount(['seats as sold' => fn ($q) => $q->where('status', 'sold')])
            ->where('starts_at', '>', now()->subDay())->orderBy('starts_at')->get()->map(fn ($s) => [
                'id' => $s->id, 'movie' => $s->movie->title, 'location' => $s->hall->location?->name ?? '-', 'hall' => $s->hall->name, 'starts_at' => $s->starts_at->format('D j M, g:i A'),
                'price' => 'KES '.number_format($s->price_standard).' / '.number_format($s->price_vip), 'sold' => $s->sold, 'status' => $s->status,
                'movie_id' => $s->movie_id, 'hall_id' => $s->hall_id, 'raw_start' => $s->starts_at->format('Y-m-d\TH:i'),
                'price_standard' => $s->price_standard, 'price_vip' => $s->price_vip]);

        return Inertia::render('Admin/Resource', [
            'title' => 'Showtimes', 'base' => '/admin/showtimes', 'singular' => 'showtime', 'deleteLabel' => 'Cancel',
            'columns' => [['key' => 'movie', 'label' => 'Movie'], ['key' => 'location', 'label' => 'Location'], ['key' => 'hall', 'label' => 'Hall'], ['key' => 'starts_at', 'label' => 'Starts'], ['key' => 'price', 'label' => 'Std / VIP'], ['key' => 'sold', 'label' => 'Sold'], ['key' => 'status', 'label' => 'Status', 'badge' => true]],
            'rows' => $rows,
            'fields' => [
                ['name' => 'movie_id', 'label' => 'Movie', 'type' => 'select', 'options' => Movie::where('status', '!=', 'archived')->orderBy('title')->get()->map(fn ($m) => [$m->id, $m->title])],
                ['name' => 'hall_id', 'label' => 'Hall', 'type' => 'select', 'options' => Hall::with('location:id,name')->where('is_active', true)->orderBy('location_id')->orderBy('name')->get()->map(fn ($h) => [$h->id, ($h->location ? $h->location->name.' · ' : '').$h->name])],
                ['name' => 'starts_at', 'label' => 'Start', 'type' => 'datetime', 'map' => 'raw_start'],
                ['name' => 'price_standard', 'label' => 'Standard price (KES)', 'type' => 'number', 'default' => 500],
                ['name' => 'price_vip', 'label' => 'VIP price (KES)', 'type' => 'number', 'default' => 800],
            ],
            'lockedOnEdit' => ['movie_id', 'hall_id', 'starts_at'],
        ]);
    }

    public function store(Request $r)
    {
        $d = $r->validate(['movie_id' => 'required|exists:movies,id', 'hall_id' => 'required|exists:halls,id', 'starts_at' => 'required|date|after:now',
            'price_standard' => 'required|integer|min:0|max:100000', 'price_vip' => 'required|integer|min:0|max:100000']);
        $movie = Movie::findOrFail($d['movie_id']);
        $start = \Carbon\Carbon::parse($d['starts_at']);
        $end = $start->copy()->addMinutes($movie->duration_min + 15);   // 15 min clean-up buffer

        DB::transaction(function () use ($d, $start, $end) {
            Hall::whereKey($d['hall_id'])->lockForUpdate()->first();     // serialise scheduling per hall
            $clash = Showtime::where('hall_id', $d['hall_id'])->where('status', 'scheduled')
                ->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists();
            if ($clash) throw ValidationException::withMessages(['starts_at' => 'This hall is already scheduled for an overlapping time.']);

            $show = Showtime::create($d + ['ends_at' => $end]);
            $rows = Hall::find($d['hall_id'])->seats()->where('is_active', true)->get()->map(fn ($s) => [
                'showtime_id' => $show->id, 'seat_id' => $s->id, 'status' => 'available',
                'price' => $s->type === 'vip' ? $d['price_vip'] : $d['price_standard']])->all();
            ShowtimeSeat::insert($rows);
        });
        return back()->with('success', 'Showtime scheduled.');
    }

    public function update(Request $r, Showtime $showtime)
    {
        $d = $r->validate(['price_standard' => 'required|integer|min:0|max:100000', 'price_vip' => 'required|integer|min:0|max:100000']);
        DB::transaction(function () use ($showtime, $d) {
            $showtime->update($d);
            // Re-price only seats that are still unsold.
            $vip = $showtime->hall->seats()->where('type', 'vip')->pluck('id');
            $unsold = ShowtimeSeat::where('showtime_id', $showtime->id)->where('status', '!=', 'sold');
            (clone $unsold)->whereIn('seat_id', $vip)->update(['price' => $d['price_vip']]);
            (clone $unsold)->whereNotIn('seat_id', $vip)->update(['price' => $d['price_standard']]);
        });
        return back()->with('success', 'Pricing updated for unsold seats.');
    }

    public function destroy(Showtime $showtime)
    {
        if ($showtime->seats()->where('status', 'sold')->exists()) {
            return back()->withErrors(['showtime' => 'Tickets were already sold for this showtime. Refund the bookings before cancelling.']);
        }
        $showtime->update(['status' => 'cancelled']);
        $showtime->seats()->where('status', 'held')->update(['status' => 'available', 'hold_token' => null, 'held_until' => null]);
        return back()->with('success', 'Showtime cancelled.');
    }
}
