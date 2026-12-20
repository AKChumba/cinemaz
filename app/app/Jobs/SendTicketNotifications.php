<?php

namespace App\Jobs;

use App\Mail\TicketsIssued;
use App\Models\Booking;
use App\Support\Sms;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;

class SendTicketNotifications implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(public int $bookingId) {}

    public function handle(Sms $sms): void
    {
        $b = Booking::with('showtime.movie', 'showtime.hall.location', 'tickets.showtimeSeat.seat')->find($this->bookingId);
        if (! $b || $b->status !== 'paid') return;
        if ($b->email) Mail::to($b->email)->send(new TicketsIssued($b));
        if ($b->phone) {
            $s = $b->showtime;
            $sms->send($b->phone, "Cinemaz: booking {$b->reference} confirmed. {$s->movie->title}, {$s->starts_at->format('D j M, g:ia')}, {$s->hall->location?->name} {$s->hall->name}. Show your QR ticket at the door: ".url('/tickets/'.$b->reference));
        }
    }
}
