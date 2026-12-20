<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Showtime;
use App\Models\TicketScan;
use App\Payments\PaymentException;
use App\Services\BookingException;
use App\Services\BookingService;
use App\Services\PaymentService;
use App\Services\SeatHoldService;
use App\Services\TicketService;
use Illuminate\Http\Request;

/** Cashier counter sales and inspector ticket scans for the mobile app. Same services as the web admin. */
class StaffController extends Controller
{
    /** A cashier or inspector assigned to a location only works with that location; managers see everything. */
    private function ownLocation(Request $r, Showtime $showtime): void
    {
        $loc = $r->user()->location_id;
        abort_if($loc && $showtime->hall->location_id !== $loc, 403, 'This showing is at another location.');
    }

    public function showtimes(Request $r)
    {
        return Showtime::with('movie:id,title,poster_url', 'hall:id,name,location_id,screen_type', 'hall.location:id,name')->where('status', 'scheduled')
            ->when($r->user()->location_id, fn ($q, $loc) => $q->whereHas('hall', fn ($h) => $h->where('location_id', $loc)))
            ->whereBetween('ends_at', [now(), now()->addDays(2)->endOfDay()])
            ->withCount(['seats as left' => fn ($q) => $q->where('status', 'available')])->orderBy('starts_at')->get()
            ->map(fn ($s) => ['id' => $s->id, 'movie' => $s->movie->title, 'poster_url' => $s->movie->poster_url, 'location' => $s->hall->location?->name,
                'hall' => $s->hall->name, 'format' => $s->hall->screen_type, 'starts_at' => $s->starts_at->toIso8601String(), 'left' => $s->left, 'price' => $s->price_standard]);
    }

    public function sell(Request $r, Showtime $showtime, SeatHoldService $holds, BookingService $bookings, PaymentService $payments)
    {
        $this->ownLocation($r, $showtime);
        $d = $r->validate(['seats' => 'required|array|min:1|max:'.config('cinema.max_seats'), 'seats.*' => 'integer', 'customer_name' => 'nullable|string|max:120',
            'phone' => 'nullable|string|max:20', 'method' => 'required|in:cash,mpesa', 'promo' => 'nullable|string|max:40']);
        if ($d['method'] === 'mpesa' && empty($d['phone'])) return response()->json(['message' => 'Phone number is required for M-Pesa.'], 422);
        $customer = ['name' => ($d['customer_name'] ?? null) ?: 'Walk-in customer', 'phone' => $d['phone'] ?? null, 'email' => null];

        $token = null;
        try {
            $token = $holds->hold($showtime->id, $d['seats']);
            if ($d['method'] === 'cash') {
                $b = $bookings->cashSale($token, $showtime->id, $customer, $d['promo'] ?? null, $r->user());

                return response()->json(['reference' => $b->reference, 'status' => $b->status, 'total' => $b->total], 201);
            }
            $b = $bookings->createFromHold($token, $showtime->id, $customer, $d['promo'] ?? null, 'counter', null, $r->user());
            $payments->startMpesa($b, $d['phone']);

            return response()->json(['reference' => $b->reference, 'status' => 'pending', 'total' => $b->total], 201);
        } catch (BookingException|PaymentException $e) {
            if ($token && ! isset($b)) $holds->releaseToken($token);

            return response()->json(['message' => $e->getMessage()] + (isset($b) ? ['reference' => $b->reference] : []), 422);
        }
    }

    /** Status of a sale made by this cashier (managers can see any counter sale). */
    public function saleStatus(Request $r, string $reference, PaymentService $payments, TicketService $tickets)
    {
        $b = Booking::where('reference', $reference)->where('channel', 'counter')
            ->when(! $r->user()->hasRole('manager'), fn ($q) => $q->where('cashier_id', $r->user()->id))->firstOrFail();

        $b->load('tickets.showtimeSeat.seat');

        return $payments->statusFor($b) + ['reference' => $b->reference, 'total' => $b->total,
            'tickets' => $b->status === 'paid' ? $b->tickets->map(fn ($t) => ['seat' => $t->showtimeSeat->seat->row_label.$t->showtimeSeat->seat->number, 'qr' => $tickets->payload($t)])->values() : []];
    }

    public function scan(Request $r, TicketService $tickets)
    {
        $d = $r->validate(['payload' => 'required|string|max:200']);
        ['result' => $result, 'ticket' => $t] = $tickets->scan($d['payload'], $r->user()->id, $r->user()->location_id);

        return ['result' => $result, 'ticket' => $t ? [
            'seat' => $t->showtimeSeat->seat->row_label.$t->showtimeSeat->seat->number, 'movie' => $t->booking->showtime->movie->title,
            'hall' => $t->booking->showtime->hall->name, 'location' => $t->booking->showtime->hall->location?->name, 'when' => $t->booking->showtime->starts_at->format('D j M, g:i A'),
            'customer' => $t->booking->customer_name, 'reference' => $t->booking->reference, 'used_at' => $t->used_at?->format('g:i:s A'),
        ] : null, 'today' => TicketScan::where('result', 'ok')->whereDate('scanned_at', today())->count()];
    }
}
