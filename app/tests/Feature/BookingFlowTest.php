<?php

use App\Models\Booking;
use App\Models\PromoCode;
use App\Models\ShowtimeSeat;
use App\Models\Ticket;
use App\Services\BookingException;
use App\Services\BookingService;
use App\Services\SeatHoldService;
use App\Services\TicketService;

it('prices seats by type and issues tickets only on payment', function () {
    [$b] = pendingBooking(['A1', 'B1']);
    expect($b->total)->toBe(1300)->and($b->status)->toBe('pending')->and(Ticket::count())->toBe(0);

    app(BookingService::class)->finalizePaid($b, 'mpesa');
    expect($b->fresh()->status)->toBe('paid')->and(Ticket::count())->toBe(2)
        ->and(ShowtimeSeat::where('status', 'sold')->count())->toBe(2);
});

it('issues tickets exactly once even when finalised repeatedly', function () {
    [$b] = pendingBooking();
    $svc = app(BookingService::class);
    $svc->finalizePaid($b, 'mpesa'); $svc->finalizePaid($b->fresh(), 'mpesa'); $svc->finalizePaid($b, 'mpesa');
    expect(Ticket::count())->toBe(2);
});

it('refuses to sell seats that were resold after the hold lapsed, and flags a refund', function () {
    [$b, $show, $s] = pendingBooking(['A1']);
    $this->travel(config('cinema.hold_minutes') + 2)->minutes();
    app(SeatHoldService::class)->releaseExpired();
    expect($b->fresh()->status)->toBe('expired');

    $t2 = app(SeatHoldService::class)->hold($show->id, [$s['A1']]);             // someone else grabs it
    app(BookingService::class)->cashSale($t2, $show->id, ['name' => 'Other'], null, user('cashier'));

    app(BookingService::class)->finalizePaid($b, 'mpesa');                       // late M-Pesa money arrives
    expect($b->fresh()->status)->toBe('needs_refund')->and(Ticket::count())->toBe(1);
});

it('reclaims its own seats when a late payment lands and the seats are still free', function () {
    [$b] = pendingBooking(['A1', 'A2']);
    $this->travel(config('cinema.hold_minutes') + 2)->minutes();
    app(SeatHoldService::class)->releaseExpired();

    app(BookingService::class)->finalizePaid($b, 'mpesa');
    expect($b->fresh()->status)->toBe('paid')->and(Ticket::count())->toBe(2);
});

it('rejects booking after the hold expired', function () {
    [$show, $s] = makeShow();
    $token = app(SeatHoldService::class)->hold($show->id, [$s['A1']]);
    $this->travel(config('cinema.hold_minutes') + 1)->minutes();
    expect(fn () => app(BookingService::class)->createFromHold($token, $show->id, ['name' => 'X']))->toThrow(BookingException::class);
});

it('applies percent and fixed promo codes and counts usage on payment', function () {
    PromoCode::create(['code' => 'TEN', 'name' => 'Ten', 'type' => 'percent', 'value' => 10]);
    [$b] = pendingBooking(['A1', 'A2'], 'ten');
    expect($b->discount)->toBe(100)->and($b->total)->toBe(900);
    app(BookingService::class)->finalizePaid($b, 'mpesa');
    expect(PromoCode::first()->used_count)->toBe(1);
});

it('rejects expired, exhausted and below-minimum promo codes', function () {
    PromoCode::create(['code' => 'OLD', 'name' => 'x', 'type' => 'fixed', 'value' => 50, 'ends_at' => now()->subDay()]);
    PromoCode::create(['code' => 'MIN', 'name' => 'x', 'type' => 'fixed', 'value' => 50, 'min_amount' => 5000]);
    PromoCode::create(['code' => 'USED', 'name' => 'x', 'type' => 'fixed', 'value' => 50, 'max_uses' => 1, 'used_count' => 1]);
    foreach (['OLD', 'MIN', 'USED', 'NOPE'] as $code) {
        expect(fn () => pendingBooking(['A1'], $code))->toThrow(BookingException::class);
    }
});

it('shares one inventory between counter and online sales', function () {
    [$show, $s] = makeShow();
    $svc = app(BookingService::class); $holds = app(SeatHoldService::class);
    $svc->cashSale($holds->hold($show->id, [$s['A1']]), $show->id, ['name' => 'Walk-in'], null, user('cashier'));

    expect(fn () => $holds->hold($show->id, [$s['A1']]))->toThrow(BookingException::class);
    expect(Booking::first()->channel)->toBe('counter')->and(Booking::first()->status)->toBe('paid');
});

it('prevents ticket reuse and rejects forged QR codes', function () {
    [$b, $show] = pendingBooking(['A1']);
    $show->update(['starts_at' => now()->addHour(), 'ends_at' => now()->addHours(3)]);
    app(BookingService::class)->finalizePaid($b, 'mpesa');
    $ticket = Ticket::first(); $svc = app(TicketService::class); $inspector = user('inspector');
    $payload = $svc->payload($ticket);

    expect($svc->scan($payload, $inspector->id)['result'])->toBe('ok')
        ->and($svc->scan($payload, $inspector->id)['result'])->toBe('used')
        ->and($svc->scan('RC1.'.$ticket->code.'.deadbeef00', $inspector->id)['result'])->toBe('invalid')
        ->and($svc->scan('garbage', $inspector->id)['result'])->toBe('invalid');
});

it('refuses to admit voided tickets and tickets far from showtime', function () {
    [$b, $show] = pendingBooking(['A1', 'A2']);
    app(BookingService::class)->finalizePaid($b, 'mpesa');
    $svc = app(TicketService::class); $ins = user('inspector');
    [$t1, $t2] = Ticket::all();

    $t1->update(['status' => 'void']);
    expect($svc->scan($svc->payload($t1), $ins->id)['result'])->toBe('void');

    $show->update(['starts_at' => now()->addDays(3), 'ends_at' => now()->addDays(3)->addHours(2)]);
    expect($svc->scan($svc->payload($t2), $ins->id)['result'])->toBe('wrong_day');
});

it('lets the customer resume an unpaid booking from another session while the seats are still theirs', function () {
    [$b, , , $token] = pendingBooking(['A1', 'A2']);
    $u = \App\Models\User::find($b->user_id);
    $this->actingAs($u)->get("/bookings/{$b->reference}/resume")->assertRedirect(route('checkout'))->assertSessionHas('pending_ref', $b->reference);
    $this->actingAs($u)->withSession(['pending_ref' => $b->reference])->get('/checkout')->assertOk()
        ->assertInertia(fn ($p) => $p->component('Checkout')->has('seats', 2));
});

it('sends the customer back to seat selection when the unpaid booking has lapsed, and hides it from other customers', function () {
    [$b] = pendingBooking(['B1']);
    $u = \App\Models\User::find($b->user_id);
    $other = user();
    $this->actingAs($other)->get("/bookings/{$b->reference}/resume")->assertNotFound();
    $this->travel(20)->minutes();
    app(\App\Services\SeatHoldService::class)->releaseExpired();
    $this->actingAs($u)->get("/bookings/{$b->reference}/resume")->assertRedirect(route('seats', $b->showtime_id))->assertSessionHas('error');
});

it('shows only the showtimes of the locations the visitor picked, and any number can be picked', function () {
    [$a] = makeShow(); [$b] = makeShow(); [$c] = makeShow();
    $locs = collect(['Eldoret', 'Nakuru', 'Kitale'])->map(fn ($n) => \App\Models\Location::create(['name' => $n, 'slug' => strtolower($n)]));
    foreach ([$a, $b, $c] as $i => $s) $s->hall->update(['location_id' => $locs[$i]->id]);
    $slug = $a->movie->slug;
    $times = fn ($resp) => collect($resp->viewData('page')['props']['days'])->flatMap(fn ($d) => $d['times'])->pluck('location')->sort()->values()->all();

    $this->get("/movies/{$slug}")->assertOk();   // nothing chosen yet = every location (here only the first movie has shows)
    $one = $this->get("/movies/{$slug}?loc={$locs[0]->id}");
    expect($times($one))->toBe(['Eldoret']);
    $this->get("/movies/{$b->movie->slug}?loc={$locs[0]->id},{$locs[1]->id}")->assertOk();   // two at once is accepted
    $both = $this->get("/movies/{$b->movie->slug}");   // remembered in the session
    expect($times($both))->toBe(['Nakuru']);           // movie b only plays in Nakuru, within the remembered {Eldoret, Nakuru}
});

it('keeps a cashier to their own location', function () {
    [$here] = makeShow(); [$there] = makeShow();
    $e = \App\Models\Location::create(['name' => 'Eldoret', 'slug' => 'eldoret']); $n = \App\Models\Location::create(['name' => 'Nakuru', 'slug' => 'nakuru']);
    $here->hall->update(['location_id' => $e->id]); $there->hall->update(['location_id' => $n->id]);
    $cashier = user('cashier'); $cashier->update(['location_id' => $e->id]);
    $this->actingAs($cashier)->get("/admin/counter/{$here->id}")->assertOk();
    $this->actingAs($cashier)->get("/admin/counter/{$there->id}")->assertForbidden();
    $this->actingAs(user('manager'))->get("/admin/counter/{$there->id}")->assertOk();
});

it('flags a ticket scanned at the wrong location without using it up', function () {
    [$b, $show] = pendingBooking(['A1']);
    $e = \App\Models\Location::create(['name' => 'Eldoret', 'slug' => 'eldoret']); $n = \App\Models\Location::create(['name' => 'Nakuru', 'slug' => 'nakuru']);
    $show->hall->update(['location_id' => $e->id]);
    $show->update(['starts_at' => now()->addHour(), 'ends_at' => now()->addHours(3)]);
    app(\App\Services\BookingService::class)->finalizePaid($b, 'cash');
    $t = $b->tickets()->first();
    $payload = app(\App\Services\TicketService::class)->payload($t);
    $svc = app(\App\Services\TicketService::class);
    expect($svc->scan($payload, user('inspector')->id, $n->id)['result'])->toBe('wrong_location');
    expect($t->fresh()->status)->not->toBe('used');
    expect($svc->scan($payload, user('inspector')->id, $e->id)['result'])->toBe('ok');
});
