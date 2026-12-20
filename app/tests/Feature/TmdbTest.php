<?php

use App\Models\Movie;
use App\Services\TmdbService;
use Illuminate\Support\Facades\Http;

beforeEach(fn () => config(['services.tmdb.token' => 'test-token']));

function fakeTmdb(string $cert = '12A'): void
{
    Http::fake([
        'api.themoviedb.org/3/search/movie*' => Http::response(['results' => [
            ['id' => 99, 'title' => 'Test Film', 'release_date' => '2026-05-01', 'poster_path' => '/p.jpg', 'overview' => 'A film.'],
        ]]),
        'api.themoviedb.org/3/movie/99*' => Http::response([
            'id' => 99, 'title' => 'Test Film', 'tagline' => 'Go.', 'overview' => 'A film about tests.', 'runtime' => 123,
            'release_date' => '2026-05-01', 'vote_average' => 7.84, 'vote_count' => 500, 'original_language' => 'en',
            'genres' => [['name' => 'Action'], ['name' => 'Drama']], 'poster_path' => '/poster.jpg', 'backdrop_path' => '/back.jpg',
            'videos' => ['results' => [
                ['site' => 'YouTube', 'type' => 'Teaser', 'key' => 'teaser1', 'size' => 1080],
                ['site' => 'YouTube', 'type' => 'Trailer', 'key' => 'trail1', 'official' => true, 'size' => 1080],
                ['site' => 'Vimeo', 'type' => 'Trailer', 'key' => 'vim', 'size' => 1080],
            ]],
            'credits' => [
                'cast' => [['name' => 'Ada Actor', 'character' => 'Lead', 'profile_path' => '/ada.jpg']],
                'crew' => [['name' => 'Dee Director', 'job' => 'Director'], ['name' => 'Pat Producer', 'job' => 'Producer']],
            ],
            'release_dates' => ['results' => [['iso_3166_1' => 'GB', 'release_dates' => [['certification' => '']]], ['iso_3166_1' => 'US', 'release_dates' => [['certification' => $cert]]]]],
        ]),
    ]);
}

it('imports a film with real artwork, trailer, cast and director', function () {
    fakeTmdb();
    $m = app(TmdbService::class)->import(99, 'now_showing');

    expect($m->title)->toBe('Test Film')->and($m->tmdb_id)->toBe(99)->and($m->status)->toBe('now_showing')
        ->and($m->duration_min)->toBe(123)->and($m->genre)->toBe('Action / Drama')->and($m->score)->toBe(7.8)
        ->and($m->poster_url)->toBe('https://image.tmdb.org/t/p/w500/poster.jpg')
        ->and($m->backdrop_url)->toBe('https://image.tmdb.org/t/p/w1280/back.jpg')
        ->and($m->trailer_url)->toBe('https://www.youtube.com/embed/trail1')   // official YouTube trailer, not teaser/Vimeo
        ->and($m->director)->toBe('Dee Director')
        ->and($m->cast[0])->toMatchArray(['name' => 'Ada Actor', 'character' => 'Lead', 'photo' => 'https://image.tmdb.org/t/p/w185/ada.jpg']);
    Http::assertSent(fn ($r) => $r->hasHeader('Authorization', 'Bearer test-token'));
});

it('maps UK/US classifications to Kenyan KFCB ratings', function (string $in, string $out) {
    fakeTmdb($in);
    expect(app(TmdbService::class)->import(99)->age_rating)->toBe($out);
})->with([['12A', '13'], ['PG-13', '13'], ['R', '16'], ['15', '16'], ['G', 'GE'], ['PG', 'PG'], ['NC-17', '18']]);

it('re-importing updates the same movie and keeps its curated status and slug', function () {
    fakeTmdb();
    $svc = app(TmdbService::class);
    $first = $svc->import(99, 'now_showing');
    $again = $svc->import(99);                       // refresh without a status

    expect(Movie::count())->toBe(1)->and($again->id)->toBe($first->id)->and($again->status)->toBe('now_showing')->and($again->slug)->toBe($first->slug);
});

it('lets only managers search and import from TMDB in the admin', function () {
    fakeTmdb();
    $this->actingAs(user('cashier'))->getJson('/admin/movies/tmdb-search?q=test')->assertForbidden();
    $this->actingAs(user('manager'))->getJson('/admin/movies/tmdb-search?q=test')->assertOk()->assertJsonPath('0.id', 99)->assertJsonPath('0.poster', 'https://image.tmdb.org/t/p/w185/p.jpg');

    $this->actingAs(user('manager'))->post('/admin/movies/import', ['tmdb_id' => 99, 'status' => 'coming_soon'])->assertSessionHas('success');
    expect(Movie::first()->status)->toBe('coming_soon');
    $this->actingAs(user('manager'))->post('/admin/movies/import', ['tmdb_id' => 99, 'status' => 'bogus'])->assertSessionHasErrors('status');
});

it('refuses to run the importer without a token', function () {
    config(['services.tmdb.token' => null]);
    $this->artisan('tmdb:import')->expectsOutputToContain('TMDB_API_READ_ACCESS_TOKEN')->assertFailed();
});
