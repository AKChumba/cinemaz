<?php

use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['services.keycloak.base_url' => 'http://kc.test', 'services.keycloak.realms' => 'cinemaz',
        'services.keycloak.client_id' => 'cinemaz-web', 'services.keycloak.client_secret' => 's3cret', 'services.keycloak.admin_client_id' => 'reg', 'services.keycloak.admin_client_secret' => 'regs']);
});

$tokens = ['access_token' => 'AT', 'refresh_token' => 'RT', 'expires_in' => 300];

it('signs in with email and password through Keycloak', function () use ($tokens) {
    Http::fake(['kc.test/realms/cinemaz/protocol/openid-connect/token' => Http::response($tokens)]);

    $this->postJson('/api/v1/auth/login', ['email' => 'a@b.co', 'password' => 'pw123456'])
        ->assertOk()->assertJson(['access_token' => 'AT', 'refresh_token' => 'RT']);

    Http::assertSent(fn ($r) => $r['grant_type'] === 'password' && $r['username'] === 'a@b.co' && $r['client_secret'] === 's3cret');
});

it('rejects wrong credentials with a friendly message', function () {
    Http::fake(['*' => Http::response(['error' => 'invalid_grant', 'error_description' => 'Invalid user credentials'], 401)]);

    $this->postJson('/api/v1/auth/login', ['email' => 'a@b.co', 'password' => 'nope'])
        ->assertStatus(422)->assertJson(['message' => 'Wrong email or password.']);
});

it('registers a customer then signs them in', function () use ($tokens) {
    Http::fake([
        '*/openid-connect/token' => Http::sequence()
            ->push(['access_token' => 'SA'])   // service account
            ->push($tokens),                    // password login
        '*/admin/realms/cinemaz/users' => Http::response('', 201),
    ]);

    $this->postJson('/api/v1/auth/register', ['name' => 'Jane Doe', 'email' => 'jane@x.co', 'password' => 'longenough1'])
        ->assertCreated()->assertJson(['access_token' => 'AT']);

    Http::assertSent(fn ($r) => str_ends_with($r->url(), '/users') && $r['firstName'] === 'Jane' && $r['lastName'] === 'Doe'
        && $r['credentials'][0]['temporary'] === false && $r->hasHeader('Authorization', 'Bearer SA'));
});

it('tells the user when the email is already registered', function () {
    Http::fake([
        '*/openid-connect/token' => Http::response(['access_token' => 'SA']),
        '*/users' => Http::response(['errorMessage' => 'exists'], 409),
    ]);

    $this->postJson('/api/v1/auth/register', ['name' => 'Jane', 'email' => 'jane@x.co', 'password' => 'longenough1'])
        ->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'already exists'));
});

it('validates sign-up input and refreshes tokens', function () use ($tokens) {
    $this->postJson('/api/v1/auth/register', ['name' => 'J', 'email' => 'bad', 'password' => 'short'])->assertStatus(422);

    Http::fake(['*' => Http::response($tokens)]);
    $this->postJson('/api/v1/auth/refresh', ['refresh_token' => 'RT'])->assertOk()->assertJson(['access_token' => 'AT']);
});

it('seeds starter halls and showtimes idempotently', function () {
    $loc = \App\Models\Location::create(['name' => 'Eldoret', 'slug' => 'eldoret', 'city' => 'Eldoret', 'is_active' => true]);
    \App\Models\Movie::create(['title' => 'X', 'slug' => 'x', 'genre' => 'Drama', 'duration_min' => 100, 'age_rating' => 'PG', 'status' => 'now_showing', 'synopsis' => 's', 'language' => 'English']);

    $this->artisan('cinemaz:seed-schedule', ['--days' => 2])->assertSuccessful();
    $shows = \App\Models\Showtime::count();
    expect($loc->halls()->count())->toBe(3)->and($shows)->toBeGreaterThan(0)
        ->and(\App\Models\ShowtimeSeat::count())->toBeGreaterThan(100);

    $this->artisan('cinemaz:seed-schedule', ['--days' => 2])->assertSuccessful();
    expect(\App\Models\Showtime::count())->toBe($shows);
});
