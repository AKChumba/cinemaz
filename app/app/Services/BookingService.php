<?php

namespace App\Services;

use App\Jobs\SendTicketNotifications;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\PromoCode;
use App\Models\ShowtimeSeat;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BookingService
{
    public function __construct(private PromoService $promos) {}

    /** Turn a live hold into a pending booking. Online and counter sales both use this. */
    public function createFromHold(string $token, int $showtimeId, array $customer, ?string $promoCode = null,
        string $channel = 'online', ?User $user = null, ?User $cashier = null): Booking
    {
        return DB::transaction(function () use ($token, $showtimeId, $customer, $promoCode, $channel, $user, $cashier) {
            $seats = ShowtimeSeat::where('hold_token', $token)->where('showtime_id', $showtimeId)
                ->where('status', 'held')->orderBy('id')->lockForUpdate()->get();
            if ($seats->isEmpty() || $seats->contains(fn ($s) => $s->held_until?->isPast())) {
                throw new BookingException('Your seat hold has expired. Please select your seats again.');
            }
            $subtotal = (int) $seats->sum('price');
            $promo = null; $discount = 0;
            if ($promoCode) {
                $promo = $this->promos->find($promoCode, $subtotal);
                $discount = $this->promos->discount($promo, $subtotal);
            }
            $booking = Booking::create([
                'reference' => $this->newReference(),
                'user_id' => $user?->id, 'cashier_id' => $cashier?->id,
                'showtime_id' => $showtimeId, 'channel' => $channel,
                'customer_name' => $customer['name'], 'phone' => $customer['phone'] ?? null, 'email' => $customer['email'] ?? null,
                'status' => 'pending', 'subtotal' => $subtotal, 'discount' => $discount, 'total' => $subtotal - $discount,
                'promo_code_id' => $promo?->id, 'seat_ids' => $seats->pluck('id')->all(),
            ]);
            ShowtimeSeat::whereIn('id', $seats->pluck('id'))->update(['booking_id' => $booking->id]);

            return $booking;
        });
    }

    /**
     * Atomic ticket issuance. Safe to call repeatedly (callback + poll + reconcile job can race):
     * the booking row lock serialises them and a paid booking returns immediately.
     */
    public function finalizePaid(Booking $booking, string $method): Booking
    {
        $issued = false;
        $booking = DB::transaction(function () use ($booking, $method, &$issued) {
            $b = Booking::whereKey($booking->id)->lockForUpdate()->firstOrFail();
            if ($b->status === 'paid') return $b;

            $seats = ShowtimeSeat::whereIn('id', $b->seat_ids)->orderBy('id')->lockForUpdate()->get();
            $ours = fn (ShowtimeSeat $s) => $s->booking_id === $b->id && $s->status === 'held';
            $reclaimable = fn (ShowtimeSeat $s) => $s->status === 'available'
                || ($s->status === 'held' && $s->held_until?->isPast());

            if ($seats->count() !== count($b->seat_ids) || ! $seats->every(fn ($s) => $ours($s) || $reclaimable($s))) {
                // Money arrived but the seats went to someone else: flag for refund, never double-sell.
                $b->update(['status' => 'needs_refund', 'payment_method' => $method]);
                return $b;
            }
            ShowtimeSeat::whereIn('id', $seats->pluck('id'))->update([
                'status' => 'sold', 'booking_id' => $b->id, 'hold_token' => null, 'held_until' => null,
            ]);
            foreach ($seats as $s) {
                Ticket::create(['booking_id' => $b->id, 'showtime_seat_id' => $s->id, 'code' => $this->newTicketCode()]);
            }
            if ($b->promo_code_id) PromoCode::whereKey($b->promo_code_id)->increment('used_count');
            $b->update(['status' => 'paid', 'paid_at' => now(), 'payment_method' => $method]);
            $issued = true;

            return $b;
        });

        if ($issued) SendTicketNotifications::dispatch($booking->id)->afterCommit();

        return $booking;
    }

    /** Counter sale paid in cash: hold -> booking -> tickets in one request. */
    /**
     * Pick an unpaid booking up again: if its seats are still ours, extend the hold and return the hold token (null = seats are gone).
     */
    public function reopen(Booking $b, int $holdMinutes): ?string
    {
        return DB::transaction(function () use ($b, $holdMinutes) {
            if ($b->status !== 'pending') return null;
            $seats = ShowtimeSeat::whereIn('id', $b->seat_ids)->where('booking_id', $b->id)->where('status', 'held')->orderBy('id')->lockForUpdate()->get();
            if ($seats->count() !== count($b->seat_ids)) return null;
            ShowtimeSeat::whereIn('id', $seats->pluck('id'))->update(['held_until' => now()->addMinutes($holdMinutes)]);

            return $seats->first()->hold_token;
        });
    }

    public function cashSale(string $token, int $showtimeId, array $customer, ?string $promo, User $cashier): Booking
    {
        $booking = $this->createFromHold($token, $showtimeId, $customer, $promo, 'counter', null, $cashier);
        $booking->payments()->create(['gateway' => 'cash', 'amount' => $booking->total, 'status' => 'succeeded']);

        return $this->finalizePaid($booking, 'cash');
    }

    private function newReference(): string
    {
        do { $ref = 'RC'.Str::upper(Str::random(8)); $ref = strtr($ref, ['O' => '7', '0' => '8', 'I' => '9', '1' => '6']); }
        while (Booking::where('reference', $ref)->exists());
        return $ref;
    }

    private function newTicketCode(): string
    {
        return Str::upper(Str::random(24));
    }
}
