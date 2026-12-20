<?php

use App\Models\Payment;
use App\Models\Ticket;
use App\Payments\DarajaGateway;
use App\Payments\PaymentException;
use App\Services\PaymentService;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['services.mpesa' => ['env' => 'sandbox', 'key' => 'k', 'secret' => 's', 'shortcode' => '174379', 'passkey' => 'p',
        'callback_url' => 'https://example.test/api/mpesa/callback', 'callback_token' => 'tok']]);
    Cache::flush();
});

function fakeDaraja(string $queryResult = '0'): void
{
    Http::fake([
        '*/oauth/v1/generate*' => Http::response(['access_token' => 'abc']),
        '*/stkpush/v1/processrequest' => Http::response(['ResponseCode' => '0', 'MerchantRequestID' => 'm1', 'CheckoutRequestID' => 'ws_CO_1']),
        '*/stkpushquery/v1/query' => Http::response(['ResultCode' => $queryResult, 'ResultDesc' => 'desc']),
    ]);
}

function callbackBody(int $code = 0, int $amount = 500, string $receipt = 'QWE123RTY4'): array
{
    return ['Body' => ['stkCallback' => ['MerchantRequestID' => 'm1', 'CheckoutRequestID' => 'ws_CO_1', 'ResultCode' => $code, 'ResultDesc' => 'x',
        'CallbackMetadata' => $code === 0 ? ['Item' => [['Name' => 'Amount', 'Value' => $amount], ['Name' => 'MpesaReceiptNumber', 'Value' => $receipt], ['Name' => 'PhoneNumber', 'Value' => 254712345678]]] : null]]];
}

it('normalises Kenyan phone formats', function () {
    foreach (['0712345678', '+254712345678', '254712345678', '712 345 678', '0112345678'] as $raw) {
        expect(DarajaGateway::normalizePhone($raw))->toStartWith('254');
    }
    expect(DarajaGateway::normalizePhone('12345'))->toBeNull();
});

it('sends an STK push with the booking amount and reference', function () {
    fakeDaraja(); [$b] = pendingBooking(['A1']);
    $p = app(PaymentService::class)->startMpesa($b, '0712345678');

    expect($p->checkout_request_id)->toBe('ws_CO_1')->and($p->phone)->toBe('254712345678')->and($p->amount)->toBe(500);
    Http::assertSent(fn ($r) => str_contains($r->url(), 'processrequest') && $r['Amount'] === 500 && $r['AccountReference'] === $b->reference
        && $r['CallBackURL'] === 'https://example.test/api/mpesa/callback/tok');
});

it('does not send a second prompt while one is still fresh', function () {
    fakeDaraja(); [$b] = pendingBooking(['A1']);
    $svc = app(PaymentService::class);
    $svc->startMpesa($b, '0712345678'); $svc->startMpesa($b, '0712345678');
    expect(Payment::count())->toBe(1);
});

it('issues tickets after a successful callback verified against Daraja', function () {
    fakeDaraja('0'); [$b] = pendingBooking(['A1']);
    app(PaymentService::class)->startMpesa($b, '0712345678');

    $this->postJson('/api/mpesa/callback/tok', callbackBody())->assertOk();
    expect($b->fresh()->status)->toBe('paid')->and(Ticket::count())->toBe(1)
        ->and(Payment::first()->receipt)->toBe('QWE123RTY4')->and(Payment::first()->status)->toBe('succeeded');
});

it('ignores duplicate callbacks', function () {
    fakeDaraja('0'); [$b] = pendingBooking(['A1', 'A2']);
    app(PaymentService::class)->startMpesa($b, '0712345678');
    foreach (range(1, 3) as $_) $this->postJson('/api/mpesa/callback/tok', callbackBody(0, 1000));
    expect(Ticket::count())->toBe(2)->and($b->fresh()->status)->toBe('paid');
});

it('does not trust a forged success callback when Daraja says otherwise', function () {
    fakeDaraja('1032'); [$b] = pendingBooking(['A1']);          // Daraja query: cancelled by user
    app(PaymentService::class)->startMpesa($b, '0712345678');
    $this->postJson('/api/mpesa/callback/tok', callbackBody(0));

    expect($b->fresh()->status)->toBe('pending')->and(Ticket::count())->toBe(0)->and(Payment::first()->status)->toBe('cancelled');
});

it('rejects callbacks to the wrong secret path', function () {
    fakeDaraja(); [$b] = pendingBooking(['A1']);
    app(PaymentService::class)->startMpesa($b, '0712345678');
    $this->postJson('/api/mpesa/callback/wrong', callbackBody())->assertNotFound();
    expect(Ticket::count())->toBe(0);
});

it('records cancelled and failed payments without issuing tickets', function (string $code, string $status) {
    fakeDaraja($code); [$b] = pendingBooking(['A1']);
    app(PaymentService::class)->startMpesa($b, '0712345678');
    $this->postJson('/api/mpesa/callback/tok', callbackBody((int) $code));
    expect(Payment::first()->status)->toBe($status)->and(Ticket::count())->toBe(0)->and($b->fresh()->status)->toBe('pending');
})->with([['1032', 'cancelled'], ['1', 'failed'], ['2001', 'failed']]);

it('rejects underpayment', function () {
    fakeDaraja('0'); [$b] = pendingBooking(['A1']);
    app(PaymentService::class)->startMpesa($b, '0712345678');
    $this->postJson('/api/mpesa/callback/tok', callbackBody(0, 100));
    expect(Payment::first()->status)->toBe('failed')->and(Ticket::count())->toBe(0);
});

it('stays pending while Daraja is still processing, then settles via the sweeper', function () {
    Http::fake([
        '*/oauth/v1/generate*' => Http::response(['access_token' => 'abc']),
        '*/stkpush/v1/processrequest' => Http::response(['ResponseCode' => '0', 'MerchantRequestID' => 'm1', 'CheckoutRequestID' => 'ws_CO_1']),
        '*/stkpushquery/v1/query' => Http::sequence()->push(['errorCode' => '500.001.1001', 'errorMessage' => 'being processed'], 500)->push(['ResultCode' => '4999', 'ResultDesc' => 'The transaction is still under processing'])->push(['ResultCode' => '0', 'ResultDesc' => 'ok']),
    ]);
    [$b] = pendingBooking(['A1']);
    $svc = app(PaymentService::class);
    $svc->startMpesa($b, '0712345678');
    $this->travel(40)->seconds();

    expect($svc->reconcilePending())->toBe(0)->and($b->fresh()->status)->toBe('pending');
    expect($svc->reconcilePending())->toBe(0)->and($b->fresh()->status)->toBe('pending');   // live Daraja: HTTP 200 + ResultCode 4999 is not final
    $svc->reconcilePending();
    expect($b->fresh()->status)->toBe('paid');
});

it('rejects invalid phone numbers before calling Safaricom', function () {
    Http::fake(); [$b] = pendingBooking(['A1']);
    expect(fn () => app(PaymentService::class)->startMpesa($b, '123'))->toThrow(PaymentException::class);
    Http::assertNothingSent();
});

it('keeps seats while an STK prompt is outstanding even if the original hold would have lapsed', function () {
    fakeDaraja(); [$b, , $s] = pendingBooking(['A1']);
    $this->travel(config('cinema.hold_minutes') - 1)->minutes();            // hold about to lapse
    app(PaymentService::class)->startMpesa($b, '0712345678');               // customer taps Pay now
    $this->travel(4)->minutes();                                                 // past the original expiry
    app(\App\Services\SeatHoldService::class)->releaseExpired();

    expect($b->fresh()->status)->toBe('pending')->and(\App\Models\ShowtimeSeat::find($s['A1'])->status)->toBe('held');
});

it('fails cleanly, without a 500, when Daraja credentials are missing or Safaricom is down', function () {
    config(['services.mpesa.key' => null]);
    [$b] = pendingBooking(['A1']);
    expect(fn () => app(PaymentService::class)->startMpesa($b, '0712345678'))->toThrow(PaymentException::class, 'not configured');
    expect(Payment::first()->status)->toBe('failed');

    config(['services.mpesa.key' => 'k']); Cache::flush();
    Http::fake(['*' => Http::response('boom', 503)]);
    [$b2] = pendingBooking(['A2']);
    expect(fn () => app(PaymentService::class)->startMpesa($b2, '0712345678'))->toThrow(PaymentException::class);
    expect($b2->fresh()->status)->toBe('pending');     // seats stay held; customer may retry
});
