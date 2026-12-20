<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\ShowtimeSeat;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Temporary seat holds. The showtime_seats row is the lock target: every state change
 * happens in a transaction holding SELECT ... FOR UPDATE on the affected rows, and the
 * unique (showtime_id, seat_id) key means a seat can never exist twice.
 */
class SeatHoldService
{
    public function holdMinutes(): int { return (int) config('cinema.hold_minutes'); }

    /** @param array<int> $showtimeSeatIds  @return string hold token */
    public function hold(int $showtimeId, array $showtimeSeatIds, ?string $existingToken = null): string
    {
        $ids = array_values(array_unique(array_map('intval', $showtimeSeatIds)));
        if (! $ids || count($ids) > config('cinema.max_seats')) {
            throw new BookingException('Select between 1 and '.config('cinema.max_seats').' seats.');
        }
        $token = $existingToken ?: Str::random(40);

        return DB::transaction(function () use ($showtimeId, $ids, $token) {
            $rows = ShowtimeSeat::whereIn('id', $ids)->where('showtime_id', $showtimeId)
                ->orderBy('id')->lockForUpdate()->get();   // consistent order => no deadlocks
            if ($rows->count() !== count($ids)) {
                throw new BookingException('Some seats do not exist for this showing.');
            }
            // Drop this token's previous selection that is no longer wanted.
            $this->releaseToken($token, exceptIds: $ids, showtimeId: $showtimeId);

            foreach ($rows as $row) {
                $free = $row->status === 'available'
                    || ($row->status === 'held' && ($row->held_until === null || $row->held_until->isPast()))
                    || ($row->status === 'held' && $row->hold_token === $token);
                if (! $free) {
                    throw new BookingException('One or more seats were just taken. Please pick different seats.');
                }
            }
            ShowtimeSeat::whereIn('id', $ids)->update([
                'status' => 'held', 'hold_token' => $token, 'booking_id' => null,
                'held_until' => now()->addMinutes($this->holdMinutes()),
            ]);

            return $token;
        });
    }

    public function releaseToken(string $token, array $exceptIds = [], ?int $showtimeId = null): int
    {
        return ShowtimeSeat::where('hold_token', $token)->where('status', 'held')
            ->whereNull('booking_id')
            ->when($showtimeId, fn ($q) => $q->where('showtime_id', $showtimeId))
            ->when($exceptIds, fn ($q) => $q->whereNotIn('id', $exceptIds))
            ->update(['status' => 'available', 'hold_token' => null, 'held_until' => null]);
    }

    /** Release expired holds and expire their unpaid bookings. Idempotent; run every minute. */
    public function releaseExpired(): int
    {
        return DB::transaction(function () {
            $expired = ShowtimeSeat::where('status', 'held')->where('held_until', '<', now())
                ->orderBy('id')->lockForUpdate()->get();
            if ($expired->isEmpty()) return 0;

            $bookingIds = $expired->pluck('booking_id')->filter()->unique();
            if ($bookingIds->isNotEmpty()) {
                // A booking whose STK push is still in flight keeps its seats (grace window).
                $live = Booking::whereIn('id', $bookingIds)->where('status', 'pending')
                    ->whereHas('payments', fn ($q) => $q->where('status', 'pending')
                        ->where('created_at', '>', now()->subMinutes(config('cinema.stk_grace_minutes'))))
                    ->pluck('id');
                $expired = $expired->reject(fn ($s) => $live->contains($s->booking_id));
                Booking::whereIn('id', $bookingIds->diff($live))->where('status', 'pending')->update(['status' => 'expired']);
            }
            ShowtimeSeat::whereIn('id', $expired->pluck('id'))->update([
                'status' => 'available', 'hold_token' => null, 'held_until' => null, 'booking_id' => null,
            ]);

            return $expired->count();
        });
    }
}
