<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class BookingAdminController extends Controller
{
    public function index(Request $r)
    {
        $q = Booking::with('showtime.movie:id,title', 'payments')->withCount('tickets')
            ->when($r->status, fn ($q, $s) => $q->where('status', $s))->when($r->channel, fn ($q, $c) => $q->where('channel', $c))
            ->when($r->q, fn ($q, $t) => $q->where(fn ($w) => $w->where('reference', 'like', "%$t%")->orWhere('phone', 'like', "%$t%")->orWhere('customer_name', 'like', "%$t%")))
            ->latest()->paginate(25)->withQueryString();

        return Inertia::render('Admin/Bookings', [
            'filters' => $r->only('q', 'status', 'channel'),
            'bookings' => $q->through(fn ($b) => [
                'id' => $b->id, 'reference' => $b->reference, 'customer' => $b->customer_name, 'phone' => $b->phone, 'channel' => $b->channel, 'status' => $b->status,
                'total' => $b->total, 'tickets' => $b->tickets_count, 'movie' => $b->showtime->movie->title, 'show' => $b->showtime->starts_at->format('D j M, g:i A'),
                'method' => $b->payment_method, 'receipt' => $b->payments->firstWhere('status', 'succeeded')?->receipt, 'created' => $b->created_at->format('j M, g:i A'),
            ]),
        ]);
    }

    /** Void tickets and free the seats. Money is refunded manually via M-Pesa/cash; status records that. */
    public function cancel(Booking $booking)
    {
        DB::transaction(function () use ($booking) {
            $b = Booking::whereKey($booking->id)->lockForUpdate()->first();
            if (in_array($b->status, ['cancelled', 'expired'])) return;
            $b->tickets()->update(['status' => 'void']);
            \App\Models\ShowtimeSeat::whereIn('id', $b->seat_ids)->where('booking_id', $b->id)->update(['status' => 'available', 'booking_id' => null, 'hold_token' => null, 'held_until' => null]);
            $b->update(['status' => 'cancelled']);
        });
        return back()->with('success', "Booking {$booking->reference} cancelled and seats released. Refund the customer manually if they paid.");
    }
}
