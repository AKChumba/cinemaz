<?php

namespace App\Services;

use App\Models\Ticket;
use App\Models\TicketScan;
use Illuminate\Support\Facades\DB;

/** QR payload: RC1.<24-char random code>.<10-char HMAC>. The HMAC lets scanners reject forgeries offline. */
class TicketService
{
    public function payload(Ticket $t): string
    {
        return 'RC1.'.$t->code.'.'.$this->sign($t->code);
    }

    private function sign(string $code): string
    {
        return substr(hash_hmac('sha256', $code, (string) config('cinema.ticket_key')), 0, 10);
    }

    public function parse(string $payload): ?string
    {
        $parts = explode('.', trim($payload));
        if (count($parts) !== 3 || $parts[0] !== 'RC1') return null;
        return hash_equals($this->sign($parts[1]), $parts[2]) ? $parts[1] : null;
    }

    /** @return array{result:string,ticket:?Ticket} result: ok|used|void|invalid|wrong_day */
    public function scan(string $payload, int $inspectorId, ?int $locationId = null): array
    {
        $code = $this->parse($payload);
        if (! $code) {
            $this->log(null, $inspectorId, 'invalid');
            return ['result' => 'invalid', 'ticket' => null];
        }

        return DB::transaction(function () use ($code, $inspectorId, $locationId) {
            $t = Ticket::where('code', $code)->lockForUpdate()->first();
            if (! $t) { $this->log(null, $inspectorId, 'invalid'); return ['result' => 'invalid', 'ticket' => null]; }
            $t->load('booking.showtime.movie', 'booking.showtime.hall.location', 'showtimeSeat.seat');

            $result = match (true) {
                $t->status === 'used' => 'used',
                $t->status === 'void' || $t->booking->status !== 'paid' => 'void',
                $locationId && $t->booking->showtime->hall->location_id !== $locationId => 'wrong_location',
                ! $this->withinWindow($t) => 'wrong_day',
                default => 'ok',
            };
            if ($result === 'ok') {
                $t->update(['status' => 'used', 'used_at' => now(), 'used_by' => $inspectorId]);
            }
            $this->log($t->id, $inspectorId, $result);

            return ['result' => $result, 'ticket' => $t];
        });
    }

    private function withinWindow(Ticket $t): bool
    {
        $s = $t->booking->showtime;
        return now()->between($s->starts_at->copy()->subHours(config('cinema.entry_open_hours')), $s->ends_at);
    }

    private function log(?int $ticketId, int $inspectorId, string $result): void
    {
        TicketScan::create(['ticket_id' => $ticketId, 'inspector_id' => $inspectorId, 'result' => $result]);
    }
}
