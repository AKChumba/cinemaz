<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\TicketScan;
use App\Services\TicketService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ScannerController extends Controller
{
    public function index()
    {
        return Inertia::render('Admin/Scanner', ['today' => TicketScan::where('result', 'ok')->whereDate('scanned_at', today())->count()]);
    }

    public function scan(Request $r, TicketService $tickets)
    {
        $d = $r->validate(['payload' => 'required|string|max:200']);
        ['result' => $result, 'ticket' => $t] = $tickets->scan($d['payload'], $r->user()->id, $r->user()->location_id);

        return ['result' => $result, 'ticket' => $t ? [
            'seat' => $t->showtimeSeat->seat->row_label.$t->showtimeSeat->seat->number, 'movie' => $t->booking->showtime->movie->title,
            'hall' => $t->booking->showtime->hall->name, 'location' => $t->booking->showtime->hall->location?->name, 'when' => $t->booking->showtime->starts_at->format('D j M, g:i A'),
            'customer' => $t->booking->customer_name, 'reference' => $t->booking->reference, 'used_at' => $t->used_at?->format('g:i:s A'),
        ] : null];
    }
}
