<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Api\SeatMapController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\Controller;
use App\Models\Showtime;
use App\Payments\PaymentException;
use App\Services\BookingException;
use App\Services\BookingService;
use App\Services\PaymentService;
use App\Services\SeatHoldService;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Walk-in sales. Uses the very same seat inventory, hold and booking services as the website. */
class CounterController extends Controller
{
    public function index(Request $request)
    {
        $shows = Showtime::with('movie:id,title,poster_url', 'hall:id,name,location_id', 'hall.location:id,name')->where('status', 'scheduled')
            ->when($request->user()->location_id, fn ($q, $loc) => $q->whereHas('hall', fn ($h) => $h->where('location_id', $loc)))
            ->whereBetween('ends_at', [now(), now()->addDays(2)->endOfDay()])
            ->withCount(['seats as left' => fn ($q) => $q->where('status', 'available')])->orderBy('starts_at')->get()
            ->map(fn ($s) => ['id' => $s->id, 'movie' => $s->movie->title, 'poster' => $s->movie->poster_url, 'hall' => ($s->hall->location ? $s->hall->location->name.' · ' : '').$s->hall->name,
                'when' => $s->starts_at->format('D j M, g:i A'), 'left' => $s->left, 'price' => $s->price_standard]);

        return Inertia::render('Admin/Counter', ['showtimes' => $shows]);
    }

    public function show(Request $request, Showtime $showtime)
    {
        $this->ensureOwnLocation($request, $showtime);
        $showtime->load('movie', 'hall');

        return Inertia::render('Admin/CounterSale', ['showtime' => BookingController::showtimeDto($showtime), 'map' => SeatMapController::payload($showtime), 'maxSeats' => config('cinema.max_seats')]);
    }

    public function sell(Request $r, Showtime $showtime, SeatHoldService $holds, BookingService $bookings, PaymentService $payments)
    {
        $this->ensureOwnLocation($r, $showtime);
        $d = $r->validate(['seats' => 'required|array|min:1', 'seats.*' => 'integer', 'customer_name' => 'nullable|string|max:120',
            'phone' => 'nullable|string|max:20', 'method' => 'required|in:cash,mpesa', 'promo' => 'nullable|string|max:40']);
        if ($d['method'] === 'mpesa' && empty($d['phone'])) return response()->json(['message' => 'Phone number is required for M-Pesa.'], 422);
        $customer = ['name' => ($d['customer_name'] ?? null) ?: 'Walk-in customer', 'phone' => $d['phone'] ?? null, 'email' => null];

        $token = null;
        try {
            $token = $holds->hold($showtime->id, $d['seats']);
            if ($d['method'] === 'cash') {
                $b = $bookings->cashSale($token, $showtime->id, $customer, $d['promo'] ?? null, $r->user());
                return ['reference' => $b->reference, 'status' => $b->status];
            }
            $b = $bookings->createFromHold($token, $showtime->id, $customer, $d['promo'] ?? null, 'counter', null, $r->user());
            $payments->startMpesa($b, $d['phone']);
            return ['reference' => $b->reference, 'status' => 'pending'];
        } catch (BookingException|PaymentException $e) {
            if ($token && ! isset($b)) $holds->releaseToken($token);
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    /** A cashier assigned to a location only sells for that location. Managers and unassigned staff see everything. */
    private function ensureOwnLocation(Request $r, Showtime $showtime): void
    {
        $loc = $r->user()->location_id;
        abort_if($loc && $showtime->hall->location_id !== $loc, 403, 'This showing is at another location.');
    }
}
