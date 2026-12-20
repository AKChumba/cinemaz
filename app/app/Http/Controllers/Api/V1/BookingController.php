<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\SeatMapController;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Showtime;
use App\Models\ShowtimeSeat;
use App\Payments\PaymentException;
use App\Services\BookingException;
use App\Services\BookingService;
use App\Services\PaymentService;
use App\Services\SeatHoldService;
use App\Services\TicketService;
use Illuminate\Http\Request;

/** Booking flow for the mobile app. Same services as the website, so one seat inventory and one payment path. */
class BookingController extends Controller
{
    private function fail(\Throwable $e)
    {
        return response()->json(['message' => $e->getMessage()], 422);
    }

    private function own(Request $r, string $reference): Booking
    {
        return Booking::where('reference', $reference)->where('user_id', $r->user()->id)->firstOrFail();
    }

    private function showtime(Showtime $s): array
    {
        $s->loadMissing('movie', 'hall.location');

        return ['id' => $s->id, 'movie' => $s->movie->only('title', 'slug', 'poster_url', 'age_rating', 'duration_min'),
            'location' => $s->hall->location?->name, 'address' => $s->hall->location?->address, 'hall' => $s->hall->name, 'format' => $s->hall->screen_type,
            'starts_at' => $s->starts_at->toIso8601String()];
    }

    public function seats(Request $r, Showtime $showtime)
    {
        return ['showtime' => $this->showtime($showtime)] + SeatMapController::payload($showtime, $r->query('hold_token'));
    }

    public function hold(Request $r, Showtime $showtime, SeatHoldService $holds)
    {
        $d = $r->validate(['seats' => 'required|array|min:1|max:'.config('cinema.max_seats'), 'seats.*' => 'integer', 'hold_token' => 'nullable|string|max:64']);
        try {
            $token = $holds->hold($showtime->id, $d['seats'], $d['hold_token'] ?? null);
        } catch (BookingException $e) {
            return $this->fail($e);
        }
        $seats = ShowtimeSeat::where('hold_token', $token)->where('showtime_id', $showtime->id)->where('status', 'held')->with('seat')->get();

        return ['hold_token' => $token, 'expires_at' => $seats->min('held_until')?->toIso8601String(), 'subtotal' => (int) $seats->sum('price'),
            'seats' => $seats->map(fn ($s) => ['id' => $s->id, 'label' => $s->seat->row_label.$s->seat->number, 'type' => $s->seat->type, 'price' => $s->price])->values()];
    }

    /** Turn a hold into an unpaid booking and send the M-Pesa prompt. */
    public function store(Request $r, BookingService $bookings, PaymentService $payments)
    {
        $d = $r->validate(['showtime_id' => 'required|integer|exists:showtimes,id', 'hold_token' => 'required|string|max:64',
            'phone' => 'required|string|max:20', 'promo' => 'nullable|string|max:40']);
        $u = $r->user();
        try {
            $booking = $bookings->createFromHold($d['hold_token'], (int) $d['showtime_id'],
                ['name' => $u->name, 'email' => $u->email, 'phone' => $d['phone']], $d['promo'] ?? null, 'online', $u);
        } catch (BookingException $e) {
            return $this->fail($e);
        }
        try {
            $payments->startMpesa($booking, $d['phone']);
        } catch (PaymentException $e) {   // the booking exists: hand back its reference so the app retries on it instead of creating a second one
            return response()->json(['message' => $e->getMessage(), 'reference' => $booking->reference], 422);
        }

        return response()->json(['reference' => $booking->reference, 'total' => $booking->total], 201);
    }

    /** Retry or complete payment for an unpaid booking (new STK prompt; seats are re-held while still ours). */
    public function pay(Request $r, string $reference, BookingService $bookings, PaymentService $payments, SeatHoldService $holds)
    {
        $d = $r->validate(['phone' => 'required|string|max:20']);
        $b = $this->own($r, $reference);
        if ($b->status === 'paid') return ['reference' => $b->reference, 'status' => 'paid'];
        if (! $bookings->reopen($b, $holds->holdMinutes())) {
            return response()->json(['message' => 'Those seats were released after the hold ran out. Please choose seats again.', 'showtime_id' => $b->showtime_id], 409);
        }
        try {
            $payments->startMpesa($b, $d['phone']);
        } catch (PaymentException $e) {
            return $this->fail($e);
        }

        return ['reference' => $b->reference, 'status' => 'pending'];
    }

    public function status(Request $r, string $reference, PaymentService $payments)
    {
        return $payments->statusFor($this->own($r, $reference));
    }

    public function show(Request $r, string $reference, TicketService $tickets)
    {
        $b = $this->own($r, $reference)->load('showtime.movie', 'showtime.hall.location', 'tickets.showtimeSeat.seat');

        return ['reference' => $b->reference, 'status' => $b->status, 'total' => $b->total, 'discount' => $b->discount, 'paid_at' => $b->paid_at?->toIso8601String(),
            'showtime' => $this->showtime($b->showtime),
            'tickets' => $b->status === 'paid' ? $b->tickets->map(fn ($t) => ['seat' => $t->showtimeSeat->seat->row_label.$t->showtimeSeat->seat->number,
                'type' => $t->showtimeSeat->seat->type, 'status' => $t->status, 'qr' => $tickets->payload($t)])->values() : []];
    }

    public function index(Request $r)
    {
        return Booking::where('user_id', $r->user()->id)->whereIn('status', ['paid', 'pending'])->with('showtime.movie:id,title,poster_url')
            ->withCount('tickets')->latest()->get()->map(fn ($b) => ['reference' => $b->reference, 'status' => $b->status, 'total' => $b->total,
                'tickets' => $b->tickets_count, 'movie' => $b->showtime->movie->title, 'poster' => $b->showtime->movie->poster_url,
                'starts_at' => $b->showtime->starts_at->toIso8601String(), 'upcoming' => $b->showtime->starts_at->isFuture()])->values();
    }
}
