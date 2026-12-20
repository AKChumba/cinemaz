<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Api\SeatMapController;
use App\Models\Booking;
use Illuminate\Support\Facades\DB;
use App\Models\Showtime;
use App\Models\ShowtimeSeat;
use App\Payments\PaymentException;
use App\Services\BookingException;
use App\Services\BookingService;
use App\Services\PaymentService;
use App\Services\PromoService;
use App\Services\SeatHoldService;
use App\Services\TicketService;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\Request;
use Inertia\Inertia;

class BookingController extends Controller
{
    public function seats(Showtime $showtime)
    {
        abort_if($showtime->status !== 'scheduled' || $showtime->starts_at->isPast(), 404);
        $showtime->load('movie', 'hall');

        return Inertia::render('Seats', [
            'showtime' => $this->showtimeDto($showtime),
            'map' => SeatMapController::payload($showtime, session('hold_token')),
            'maxSeats' => config('cinema.max_seats'),
        ]);
    }

    public function hold(Request $request, Showtime $showtime, SeatHoldService $holds)
    {
        $data = $request->validate(['seats' => 'required|array|min:1', 'seats.*' => 'integer']);
        try {
            $token = $holds->hold($showtime->id, $data['seats'], session('hold_token'));
        } catch (BookingException $e) {
            return back()->withErrors(['seats' => $e->getMessage()]);
        }
        session(['hold_token' => $token, 'hold_showtime' => $showtime->id]);
        session()->forget('pending_ref');

        return redirect()->route('checkout');
    }

    public function checkout(Request $request)
    {
        $booking = ($ref = session('pending_ref'))
            ? Booking::with('promo')->where('reference', $ref)->where('user_id', $request->user()->id)->where('status', 'pending')->first() : null;
        if ($booking) {
            $seats = ShowtimeSeat::whereIn('id', $booking->seat_ids)->where('booking_id', $booking->id)->where('status', 'held')->with('seat')->get();
        } else {
            $token = session('hold_token');
            $seats = $token ? ShowtimeSeat::where('hold_token', $token)->where('status', 'held')->where('held_until', '>', now())->with('seat')->get() : collect();
        }
        if ($seats->isEmpty()) return redirect('/')->with('error', 'Your seat hold has expired. Please choose seats again.');
        $showtime = Showtime::with('movie', 'hall')->findOrFail($seats->first()->showtime_id);

        return Inertia::render('Checkout', [
            'showtime' => $this->showtimeDto($showtime),
            'seats' => $seats->map(fn ($s) => ['id' => $s->id, 'label' => $s->seat->row_label.$s->seat->number, 'type' => $s->seat->type, 'price' => $s->price])->values(),
            'subtotal' => (int) $seats->sum('price'),
            'expiresAt' => $seats->min('held_until')->toIso8601String(),
            // a booking that already exists keeps the promo it was created with
            'lockedPromo' => $booking && $booking->discount > 0 ? ['code' => $booking->promo?->code ?? 'PROMO', 'name' => $booking->promo?->name ?? 'Discount applied', 'discount' => (int) $booking->discount] : null,
        ]);
    }

    /** Pick up an unpaid booking again (from My Bookings, any device) while its seats are still ours. */
    public function resume(Request $request, string $reference, SeatHoldService $holds)
    {
        $b = Booking::where('reference', $reference)->where('user_id', $request->user()->id)->firstOrFail();
        if ($b->status === 'paid') return redirect()->route('ticket', $b->reference);

        $token = DB::transaction(function () use ($b, $holds) {
            if ($b->status !== 'pending') return null;
            $seats = ShowtimeSeat::whereIn('id', $b->seat_ids)->where('booking_id', $b->id)->where('status', 'held')->orderBy('id')->lockForUpdate()->get();
            if ($seats->count() !== count($b->seat_ids)) return null;
            ShowtimeSeat::whereIn('id', $seats->pluck('id'))->update(['held_until' => now()->addMinutes($holds->holdMinutes())]);

            return $seats->first()->hold_token;
        });
        if (! $token) {
            return redirect()->route('seats', $b->showtime_id)->with('error', 'Those seats were released after the hold ran out. Please choose seats again.');
        }
        session(['hold_token' => $token, 'hold_showtime' => $b->showtime_id, 'pending_ref' => $b->reference]);

        return redirect()->route('checkout');
    }

    public function promo(Request $request, PromoService $promos)
    {
        $data = $request->validate(['code' => 'required|string|max:40', 'subtotal' => 'required|integer|min:0']);
        try {
            $p = $promos->find($data['code'], $data['subtotal']);
        } catch (BookingException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
        return ['code' => $p->code, 'name' => $p->name, 'discount' => $promos->discount($p, $data['subtotal'])];
    }

    public function pay(Request $request, BookingService $bookings, PaymentService $payments)
    {
        $data = $request->validate(['phone' => 'required|string|max:20', 'promo' => 'nullable|string|max:40']);
        $user = $request->user();
        try {
            $booking = ($ref = session('pending_ref'))
                ? Booking::where('reference', $ref)->where('user_id', $user->id)->where('status', 'pending')->first() : null;
            $booking ??= $bookings->createFromHold(session('hold_token', ''), (int) session('hold_showtime'),
                ['name' => $user->name, 'email' => $user->email, 'phone' => $data['phone']], $data['promo'] ?? null, 'online', $user);
            session(['pending_ref' => $booking->reference]);
            $payments->startMpesa($booking, $data['phone']);
        } catch (BookingException|PaymentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
        return ['reference' => $booking->reference];
    }

    public function status(Request $request, string $reference, PaymentService $payments)
    {
        $booking = $this->ownBooking($request, $reference);
        if ($booking->status === 'pending') {
            $pending = $booking->payments()->where('status', 'pending')->whereNotNull('checkout_request_id')->latest()->first();
            if ($pending && $pending->created_at->lt(now()->subSeconds(12))) $payments->reconcile($pending);
            $booking->refresh();
        }
        $last = $booking->payments()->latest('id')->first();

        return ['status' => $booking->status, 'payment' => $last?->status, 'message' => $last?->status === 'failed' || $last?->status === 'cancelled' ? ($last->result_desc ?: 'Payment was not completed.') : null];
    }

    public function ticket(Request $request, string $reference, TicketService $tickets)
    {
        $booking = $this->ownBooking($request, $reference);
        abort_unless($booking->status === 'paid', 404);
        $booking->load('showtime.movie', 'showtime.hall', 'tickets.showtimeSeat.seat');
        if ($request->session()->get('hold_token')) $request->session()->forget(['hold_token', 'hold_showtime', 'pending_ref']);
        $qr = new Writer(new ImageRenderer(new RendererStyle(240, 1), new SvgImageBackEnd));

        return Inertia::render('Ticket', [
            'booking' => $booking->only('reference', 'customer_name', 'total', 'discount', 'payment_method', 'paid_at'),
            'showtime' => $this->showtimeDto($booking->showtime),
            'tickets' => $booking->tickets->map(fn ($t) => [
                'seat' => $t->showtimeSeat->seat->row_label.$t->showtimeSeat->seat->number, 'type' => $t->showtimeSeat->seat->type,
                'status' => $t->status, 'svg' => $qr->writeString($tickets->payload($t)),
            ])->values(),
        ]);
    }

    public function mine(Request $request)
    {
        $rows = Booking::where('user_id', $request->user()->id)->whereIn('status', ['paid', 'pending'])
            ->with('showtime.movie:id,title,poster_url')->withCount('tickets')->latest()->get()->map(fn ($b) => [
                'reference' => $b->reference, 'status' => $b->status, 'total' => $b->total, 'tickets' => $b->tickets_count,
                'movie' => $b->showtime->movie->title, 'poster' => $b->showtime->movie->poster_url,
                'starts_at' => $b->showtime->starts_at->format('D j M Y, g:i A'), 'upcoming' => $b->showtime->starts_at->isFuture(),
            ]);

        return Inertia::render('MyBookings', ['bookings' => $rows]);
    }

    private function ownBooking(Request $request, string $reference): Booking
    {
        $b = Booking::where('reference', $reference)->firstOrFail();
        abort_unless($b->user_id === $request->user()->id || $request->user()->isStaff(), 404);
        return $b;
    }

    public static function showtimeDto(Showtime $s): array
    {
        return ['id' => $s->id, 'movie' => $s->movie->only('title', 'slug', 'poster_url', 'age_rating', 'duration_min'),
            'location' => $s->hall->location?->name, 'address' => $s->hall->location?->address,
            'hall' => $s->hall->name, 'format' => $s->hall->screen_type, 'starts_at' => $s->starts_at->format('D j M Y'), 'time' => $s->starts_at->format('g:ia')];
    }
}
