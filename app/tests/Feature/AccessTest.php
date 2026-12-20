<?php

use App\Models\Showtime;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;

function kcToken(array $roles): string
{
    $b64 = fn ($a) => rtrim(strtr(base64_encode(json_encode($a)), '+/', '-_'), '=');
    return $b64(['alg' => 'none']).'.'.$b64(['realm_access' => ['roles' => $roles]]).'.sig';
}

function fakeKeycloak(string $id, string $email, array $roles): void
{
    $u = (new SocialiteUser)->map(['id' => $id, 'name' => 'Test User', 'email' => $email]);
    $u->accessTokenResponseBody = ['access_token' => kcToken($roles), 'id_token' => 'idt'];
    $driver = new class($u) { public function __construct(private $u) {} public function user() { return $this->u; } public function redirectUrl($u) { return $this; } public function scopes($s) { return $this; } };
    Socialite::swap(new class($driver) { public function __construct(private $d) {} public function driver($name = null) { return $this->d; } });
}

it('creates a local profile from Keycloak and takes the highest realm role', function () {
    fakeKeycloak('sub-1', 'amina@t.test', ['default-roles-rupas-cinemaz', 'cashier', 'manager']);
    $this->get('/auth/keycloak/callback')->assertRedirect('/admin');

    $u = \App\Models\User::first();
    expect($u->keycloak_id)->toBe('sub-1')->and($u->role)->toBe('manager');
    $this->assertAuthenticatedAs($u);
});

it('sends customers to the storefront and re-syncs a demoted role on next login', function () {
    fakeKeycloak('sub-2', 'c@t.test', ['manager']);
    $this->get('/auth/keycloak/callback'); auth()->logout();
    fakeKeycloak('sub-2', 'c@t.test', []);
    $this->get('/auth/keycloak/callback')->assertRedirect('/');
    expect(\App\Models\User::count())->toBe(1)->and(\App\Models\User::first()->role)->toBe('customer');
});

it('keeps customers out of the admin area and guests at login', function () {
    $this->get('/admin/dashboard')->assertRedirect();
    $this->actingAs(user('customer'))->get('/admin/dashboard')->assertForbidden();
    $this->actingAs(user('customer'))->get('/admin')->assertForbidden();
});

it('enforces staff role boundaries', function () {
    $this->actingAs(user('cashier'))->get('/admin/counter')->assertOk();
    $this->actingAs(user('cashier'))->get('/admin/dashboard')->assertForbidden();
    $this->actingAs(user('cashier'))->post('/admin/scan', ['payload' => 'x'])->assertForbidden();
    $this->actingAs(user('inspector'))->post('/admin/scan', ['payload' => 'x'])->assertOk()->assertJson(['result' => 'invalid']);
    $this->actingAs(user('inspector'))->get('/admin/counter')->assertForbidden();
    $this->actingAs(user('manager'))->get('/admin/dashboard')->assertOk();
    $this->actingAs(user('super_admin'))->get('/admin/staff')->assertOk();
});

it('rejects Bearer API calls without a valid Keycloak token', function () {
    $this->getJson('/api/v1/me')->assertUnauthorized();
    $this->getJson('/api/v1/me', ['Authorization' => 'Bearer not.a.jwt'])->assertUnauthorized();
});

it('requires login to hold seats and checks overlap when scheduling', function () {
    [$show, $s] = makeShow();
    $this->post("/showtimes/{$show->id}/hold", ['seats' => [$s['A1']]])->assertRedirect();
    expect(\App\Models\ShowtimeSeat::find($s['A1'])->status)->toBe('available');

    $m = $this->actingAs(user('manager'));
    $m->post('/admin/showtimes', ['movie_id' => $show->movie_id, 'hall_id' => $show->hall_id, 'starts_at' => $show->starts_at->addMinutes(30)->toDateTimeString(),
        'price_standard' => 500, 'price_vip' => 800])->assertSessionHasErrors('starts_at');
    $m->post('/admin/showtimes', ['movie_id' => $show->movie_id, 'hall_id' => $show->hall_id, 'starts_at' => $show->starts_at->addHours(6)->toDateTimeString(),
        'price_standard' => 500, 'price_vip' => 800])->assertSessionHasNoErrors();
    expect(Showtime::count())->toBe(2);
});

it('logs in a customer, holds seats and sees the checkout', function () {
    [$show, $s] = makeShow();
    $this->actingAs(user())->post("/showtimes/{$show->id}/hold", ['seats' => [$s['A1'], $s['A2']]])->assertRedirect('/checkout');
    $this->get('/checkout')->assertOk()->assertInertia(fn ($p) => $p->component('Checkout')->where('subtotal', 1000));
});

it('sells at the counter without a customer name and rejects already-sold seats', function () {
    [$show, $s] = makeShow();
    $cashier = user('cashier');
    $r = $this->actingAs($cashier)->postJson("/admin/counter/{$show->id}/sell", ['seats' => [$s['A1']], 'method' => 'cash'])->assertOk()->assertJson(['status' => 'paid']);
    expect(\App\Models\Booking::first()->customer_name)->toBe('Walk-in customer');
    $this->actingAs($cashier)->postJson("/admin/counter/{$show->id}/sell", ['seats' => [$s['A1']], 'method' => 'cash'])->assertStatus(422);
    $this->actingAs($cashier)->postJson("/admin/counter/{$show->id}/sell", ['seats' => [$s['A2']], 'method' => 'mpesa'])->assertStatus(422); // phone required
});

it('recovers from a stale sign-in callback instead of showing a 500', function () {
    $this->withoutExceptionHandling([]);
    Socialite::swap(new class { public function driver($n = null) { return new class { public function redirectUrl($u) { return $this; } public function scopes($s) { return $this; }
        public function user() { throw new Laravel\Socialite\Two\InvalidStateException; } }; } });

    $this->get('/auth/keycloak/callback?code=x&state=y')->assertRedirect('/login');                 // first failure: one automatic retry
    $this->withUnencryptedCookie('kc_retry', '1')->get('/auth/keycloak/callback?code=x&state=y')->assertRedirect('/')->assertSessionHas('error');
    $this->get('/auth/keycloak/callback?error=login_required&state=y')->assertRedirect('/')->assertSessionHas('error');
});

it('builds the Keycloak redirect from the host the visitor used', function () {
    $r = $this->get('http://127.0.0.1:8000/login');
    expect($r->headers->get('Location'))->toContain(urlencode('http://127.0.0.1:8000/auth/keycloak/callback'));
});
