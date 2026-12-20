<x-mail::message>
# You're booked, {{ $booking->customer_name }}!

**{{ $booking->showtime->movie->title }}**
{{ $booking->showtime->starts_at->format('l j F Y, g:i A') }} · {{ $booking->showtime->hall->name }}
@if ($booking->showtime->hall->location)
{{ $booking->showtime->hall->location->name }}@if ($booking->showtime->hall->location->address), {{ $booking->showtime->hall->location->address }}@endif

@endif

Seats: {{ $booking->tickets->map(fn ($t) => $t->showtimeSeat->seat->row_label.$t->showtimeSeat->seat->number)->join(', ') }}
Total paid: KES {{ number_format($booking->total) }}
Booking reference: **{{ $booking->reference }}**

<x-mail::button :url="url('/tickets/'.$booking->reference)">View QR tickets</x-mail::button>

Cinemaz
</x-mail::message>
