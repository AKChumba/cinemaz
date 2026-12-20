<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Showtime;
use App\Models\Ticket;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index()
    {
        $paid = Booking::where('status', 'paid');
        $today = (clone $paid)->whereDate('paid_at', today());
        $upcoming = Showtime::with('movie:id,title', 'hall:id,name')->where('status', 'scheduled')
            ->whereBetween('starts_at', [now(), now()->addDays(3)])
            ->withCount(['seats', 'seats as sold' => fn ($q) => $q->where('status', 'sold')])->orderBy('starts_at')->limit(8)->get()
            ->map(fn ($s) => ['id' => $s->id, 'movie' => $s->movie->title, 'hall' => $s->hall->name, 'when' => $s->starts_at->format('D j, g:i A'),
                'sold' => $s->sold, 'capacity' => $s->seats_count, 'pct' => $s->seats_count ? round($s->sold / $s->seats_count * 100) : 0]);

        return Inertia::render('Admin/Dashboard', [
            'kpi' => [
                'today' => (int) (clone $today)->sum('total'),
                'month' => (int) (clone $paid)->whereYear('paid_at', now()->year)->whereMonth('paid_at', now()->month)->sum('total'),
                'ticketsToday' => Ticket::whereHas('booking', fn ($q) => $q->where('status', 'paid')->whereDate('paid_at', today()))->count(),
                'onlineShare' => (clone $paid)->whereMonth('paid_at', now()->month)->where('channel', 'online')->count(),
                'counterShare' => (clone $paid)->whereMonth('paid_at', now()->month)->where('channel', 'counter')->count(),
                'needsRefund' => Booking::where('status', 'needs_refund')->count(),
            ],
            'daily' => $this->daily(now()->subDays(13)->startOfDay(), now()),
            'upcoming' => $upcoming,
        ]);
    }

    public function reports(Request $request)
    {
        $from = $request->date('from') ?? now()->subDays(29); $to = $request->date('to') ?? now();
        $daily = $this->daily($from->copy()->startOfDay(), $to->copy()->endOfDay());
        $monthly = collect($daily)->groupBy(fn ($d) => substr($d['date'], 0, 7))->map(fn ($g, $m) => [
            'month' => $m, 'revenue' => $g->sum('revenue'), 'bookings' => $g->sum('bookings'), 'tickets' => $g->sum('tickets')])->values();
        $byMovie = Booking::where('bookings.status', 'paid')->whereBetween('paid_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
            ->join('showtimes', 'showtimes.id', '=', 'bookings.showtime_id')->join('movies', 'movies.id', '=', 'showtimes.movie_id')
            ->selectRaw('movies.title, SUM(bookings.total) revenue, COUNT(*) bookings')->groupBy('movies.title')->orderByDesc('revenue')->get();
        $occupancy = Showtime::with('movie:id,title', 'hall:id,name')->whereBetween('starts_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
            ->where('status', 'scheduled')->withCount(['seats', 'seats as sold' => fn ($q) => $q->where('status', 'sold')])->orderByDesc('starts_at')->limit(60)->get()
            ->map(fn ($s) => ['movie' => $s->movie->title, 'hall' => $s->hall->name, 'when' => $s->starts_at->format('D j M, g:i A'),
                'sold' => $s->sold, 'capacity' => $s->seats_count, 'pct' => $s->seats_count ? round($s->sold / $s->seats_count * 100) : 0]);

        return Inertia::render('Admin/Reports', [
            'from' => $from->toDateString(), 'to' => $to->toDateString(),
            'daily' => $daily, 'monthly' => $monthly, 'byMovie' => $byMovie, 'occupancy' => $occupancy,
            'totals' => ['revenue' => collect($daily)->sum('revenue'), 'bookings' => collect($daily)->sum('bookings'), 'tickets' => collect($daily)->sum('tickets')],
        ]);
    }

    private function daily($from, $to): array
    {
        $rows = Booking::where('status', 'paid')->whereBetween('paid_at', [$from, $to])
            ->selectRaw("DATE(paid_at) d, SUM(total) revenue, COUNT(*) bookings, SUM(CASE WHEN channel='online' THEN total ELSE 0 END) online_rev")
            ->groupBy('d')->get()->keyBy('d');
        $tickets = Ticket::join('bookings', 'bookings.id', '=', 'tickets.booking_id')->where('bookings.status', 'paid')
            ->whereBetween('bookings.paid_at', [$from, $to])->selectRaw('DATE(bookings.paid_at) d, COUNT(*) n')->groupBy('d')->pluck('n', 'd');
        $out = [];
        for ($d = $from->copy(); $d->lte($to); $d->addDay()) {
            $r = $rows->get($d->toDateString());
            $out[] = ['date' => $d->toDateString(), 'revenue' => (int) ($r->revenue ?? 0), 'bookings' => (int) ($r->bookings ?? 0),
                'tickets' => (int) ($tickets[$d->toDateString()] ?? 0), 'online' => (int) ($r->online_rev ?? 0)];
        }
        return $out;
    }
}
