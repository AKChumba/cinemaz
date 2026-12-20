<?php

use App\Models\ShowtimeSeat;
use App\Services\BookingException;
use App\Services\SeatHoldService;

it('lets only one customer hold a seat', function () {
    [$show, $s] = makeShow();
    $holds = app(SeatHoldService::class);
    $holds->hold($show->id, [$s['A1'], $s['A2']]);

    expect(fn () => $holds->hold($show->id, [$s['A2'], $s['A3']]))->toThrow(BookingException::class);
    expect(ShowtimeSeat::find($s['A3'])->status)->toBe('available'); // all-or-nothing
});

it('allows the same token to change its selection and frees dropped seats', function () {
    [$show, $s] = makeShow();
    $holds = app(SeatHoldService::class);
    $token = $holds->hold($show->id, [$s['A1'], $s['A2']]);
    $holds->hold($show->id, [$s['A2'], $s['A3']], $token);

    expect(ShowtimeSeat::find($s['A1'])->status)->toBe('available')
        ->and(ShowtimeSeat::find($s['A3'])->hold_token)->toBe($token);
});

it('lets someone take a seat whose hold has expired and sweeps expired holds', function () {
    [$show, $s] = makeShow();
    $holds = app(SeatHoldService::class);
    $holds->hold($show->id, [$s['A1'], $s['A2']]);
    $this->travel(config('cinema.hold_minutes') + 1)->minutes();

    $holds->hold($show->id, [$s['A1']]);                       // stale hold is overridable
    expect($holds->releaseExpired())->toBe(0 + 1);              // only A2 was still stale (A1 re-held)
    expect(ShowtimeSeat::find($s['A2'])->status)->toBe('available');
});

it('rejects empty selections and seats from another showtime', function () {
    [$show] = makeShow(); [, $other] = makeShow();
    $holds = app(SeatHoldService::class);
    expect(fn () => $holds->hold($show->id, []))->toThrow(BookingException::class);
    expect(fn () => $holds->hold($show->id, [$other['A1']]))->toThrow(BookingException::class);
});
