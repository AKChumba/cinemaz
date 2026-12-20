<?php

use App\Models\Location;
use App\Models\User;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/** Signs a real RS256 token and serves the matching JWKS, so the production JWT check is what runs. */
function bearerFor(User $u, array $roles = ['customer']): array
{
    static $key = null;
    $cnf = getenv('OPENSSL_CONF') ?: (is_file('C:/xampp/php/extras/openssl/openssl.cnf') ? 'C:/xampp/php/extras/openssl/openssl.cnf' : null);   // Windows PHP needs it; Linux does not
    $opts = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA] + ($cnf ? ['config' => $cnf] : []);
    $key ??= openssl_pkey_new($opts);
    openssl_pkey_export($key, $pem, null, $cnf ? ['config' => $cnf] : []);
    $d = openssl_pkey_get_details($key)['rsa'];
    $b64 = fn ($v) => rtrim(strtr(base64_encode($v), '+/', '-_'), '=');
    config(['services.keycloak.base_url' => 'https://auth.test', 'services.keycloak.realms' => 'cinemaz']);
    Cache::flush();
    Http::fake(['https://auth.test/*' => Http::response(['keys' => [['kty' => 'RSA', 'kid' => 'k1', 'use' => 'sig', 'alg' => 'RS256', 'n' => $b64($d['n']), 'e' => $b64($d['e'])]]])]);
    $jwt = JWT::encode(['iss' => 'https://auth.test/realms/cinemaz', 'sub' => $u->keycloak_id, 'name' => $u->name, 'email' => $u->email,
        'realm_access' => ['roles' => $roles], 'exp' => time() + 600], $pem, 'RS256', 'k1');

    return ['Authorization' => "Bearer $jwt"];
}


beforeEach(function () {
    config(['services.mpesa' => ['env' => 'sandbox', 'key' => 'k', 'secret' => 's', 'shortcode' => '174379', 'passkey' => 'p',
        'callback_url' => 'https://example.test/api/mpesa/callback', 'callback_token' => 'tok']]);
});

it('serves locations and a location-filtered home feed without signing in', function () {
    [$a] = makeShow(); [$b] = makeShow();
    $e = Location::create(['name' => 'Eldoret', 'slug' => 'eldoret']); $n = Location::create(['name' => 'Nakuru', 'slug' => 'nakuru']);
    $a->hall->update(['location_id' => $e->id]); $b->hall->update(['location_id' => $n->id]);
    $a->update(['starts_at' => now()->addHours(3)]); $b->update(['starts_at' => now()->addHours(3)]);

    $this->getJson('/api/v1/locations')->assertOk()->assertJsonCount(2)->assertJsonFragment(['name' => 'Nakuru']);
    $only = $this->getJson("/api/v1/home?loc={$n->id}")->assertOk()->json('now_showing');
    $withTimes = collect($only)->filter(fn ($m) => ! empty($m['next']));
    expect($withTimes)->toHaveCount(1)->and($withTimes->first()['next']['times'][0]['location'])->toBe('Nakuru');
    $this->getJson("/api/v1/movies/{$a->movie->slug}?loc={$e->id}")->assertOk()->assertJsonPath('days.0.times.0.location', 'Eldoret');
});

it('books end to end from the app: hold, M-Pesa prompt, confirmation, QR tickets', function () {
    [$show, $s] = makeShow(['starts_at' => now()->addHours(3), 'ends_at' => now()->addHours(5)]);
    $u = user('customer'); $h = bearerFor($u);
    Http::fake([
        '*/oauth/v1/generate*' => Http::response(['access_token' => 'abc']),
        '*/stkpush/v1/processrequest' => Http::response(['ResponseCode' => '0', 'MerchantRequestID' => 'm1', 'CheckoutRequestID' => 'ws_CO_9']),
        '*/stkpushquery/v1/query' => Http::response(['ResultCode' => '0', 'ResultDesc' => 'ok']),
    ] + []);

    $this->getJson("/api/v1/showtimes/{$show->id}/seats", $h)->assertOk()->assertJsonPath('showtime.movie.title', 'Test Film');
    $hold = $this->postJson("/api/v1/showtimes/{$show->id}/hold", ['seats' => [$s['A1'], $s['A2']]], $h)->assertOk()->assertJsonPath('subtotal', 1000)->json();
    $ref = $this->postJson('/api/v1/bookings', ['showtime_id' => $show->id, 'hold_token' => $hold['hold_token'], 'phone' => '0712345678'], $h)
        ->assertCreated()->json('reference');

    $this->getJson("/api/v1/bookings/$ref", $h)->assertOk()->assertJsonPath('status', 'pending')->assertJsonCount(0, 'tickets');
    $this->travel(20)->seconds();
    $this->getJson("/api/v1/bookings/$ref/status", $h)->assertOk()->assertJsonPath('status', 'paid');
    $tickets = $this->getJson("/api/v1/bookings/$ref", $h)->assertOk()->json('tickets');
    expect($tickets)->toHaveCount(2)->and($tickets[0]['qr'])->toStartWith('RC1.');
    $this->getJson('/api/v1/bookings', $h)->assertOk()->assertJsonPath('0.status', 'paid');
});

it('keeps bookings private to their owner and refuses a lapsed one with a clear 409', function () {
    [$b] = pendingBooking(['A1']);
    $owner = \App\Models\User::find($b->user_id);
    $this->getJson("/api/v1/bookings/{$b->reference}", bearerFor(user('customer')))->assertNotFound();
    $this->travel(20)->minutes();
    app(\App\Services\SeatHoldService::class)->releaseExpired();
    $this->postJson("/api/v1/bookings/{$b->reference}/pay", ['phone' => '0712345678'], bearerFor($owner))->assertStatus(409);
});

it('refuses to hold seats that are already taken', function () {
    [$show, $s] = makeShow();
    $this->postJson("/api/v1/showtimes/{$show->id}/hold", ['seats' => [$s['A1']]], bearerFor(user('customer')))->assertOk();
    $this->postJson("/api/v1/showtimes/{$show->id}/hold", ['seats' => [$s['A1']]], bearerFor(user('customer')))->assertStatus(422)->assertJsonStructure(['message']);
});

it('returns the booking reference when the M-Pesa prompt fails, so the app retries on the same booking', function () {
    [$show, $s] = makeShow();
    $h = bearerFor(user('customer'));
    Http::fake(['*/oauth/v1/generate*' => Http::response([], 500)]);
    $hold = $this->postJson("/api/v1/showtimes/{$show->id}/hold", ['seats' => [$s['A1']]], $h)->assertOk()->json();
    $r = $this->postJson('/api/v1/bookings', ['showtime_id' => $show->id, 'hold_token' => $hold['hold_token'], 'phone' => '0712345678'], $h)->assertStatus(422);
    expect($r->json('reference'))->not->toBeNull();
    expect(\App\Models\Booking::count())->toBe(1);
});

it('lets a cashier sell at the counter from the app, and keeps customers out', function () {
    [$show, $s] = makeShow(['starts_at' => now()->addHours(3), 'ends_at' => now()->addHours(5)]);
    $cashier = user('cashier'); $h = bearerFor($cashier, ['cashier']);

    $this->getJson('/api/v1/staff/showtimes', bearerFor(user('customer')))->assertForbidden();
    $this->getJson('/api/v1/staff/showtimes', $h)->assertOk()->assertJsonPath('0.id', $show->id);

    $r = $this->postJson("/api/v1/staff/showtimes/{$show->id}/sell", ['seats' => [$s['A1'], $s['A2']], 'method' => 'cash', 'customer_name' => 'Walk In'], $h)
        ->assertCreated()->assertJsonPath('status', 'paid')->assertJsonPath('total', 1000)->json();
    expect(\App\Models\Booking::where('reference', $r['reference'])->first()->cashier_id)->toBe($cashier->id);
    $this->getJson("/api/v1/staff/sales/{$r['reference']}/status", $h)->assertOk()->assertJsonPath('status', 'paid');
    $this->postJson("/api/v1/staff/showtimes/{$show->id}/sell", ['seats' => [$s['A1']], 'method' => 'cash'], $h)->assertStatus(422);   // already sold
    $this->postJson("/api/v1/staff/showtimes/{$show->id}/sell", ['seats' => [$s['B1']], 'method' => 'mpesa'], $h)->assertStatus(422);   // phone needed
});

it('lets an inspector scan tickets from the app, once each', function () {
    [$booking] = pendingBooking(['A1']);
    app(\App\Services\BookingService::class)->finalizePaid($booking, 'cash');
    $booking->showtime->update(['starts_at' => now()->addMinutes(30), 'ends_at' => now()->addHours(2)]);
    $payload = app(\App\Services\TicketService::class)->payload($booking->tickets()->first());
    $ins = user('inspector'); $h = bearerFor($ins, ['inspector']);

    $this->postJson('/api/v1/staff/scan', ['payload' => $payload], bearerFor(user('customer')))->assertForbidden();
    $this->postJson('/api/v1/staff/scan', ['payload' => $payload], $h)->assertOk()->assertJsonPath('result', 'ok')->assertJsonPath('ticket.seat', 'A1')->assertJsonPath('today', 1);
    $this->postJson('/api/v1/staff/scan', ['payload' => $payload], $h)->assertOk()->assertJsonPath('result', 'used');
    $this->postJson('/api/v1/staff/scan', ['payload' => 'garbage'], $h)->assertOk()->assertJsonPath('result', 'invalid');
});
