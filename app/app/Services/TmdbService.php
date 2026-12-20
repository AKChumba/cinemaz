<?php

namespace App\Services;

use App\Models\Movie;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/** Real film metadata from The Movie Database. Credentials come from TMDB_API_READ_ACCESS_TOKEN. */
class TmdbService
{
    public function enabled(): bool { return (bool) config('services.tmdb.token'); }

    private function get(string $path, array $query = []): array
    {
        $res = Http::withToken(config('services.tmdb.token'))->acceptJson()->timeout(15)->retry(2, 300)
            ->get(config('services.tmdb.base').$path, $query + ['language' => 'en-US'])->throw();

        return $res->json();
    }

    public function img(?string $path, string $size): ?string
    {
        return $path ? config('services.tmdb.image').'/'.$size.$path : null;
    }

    /** @return array<int,array{id:int,title:string,year:?string,poster:?string,overview:string}> */
    public function search(string $q): array
    {
        return collect($this->get('/search/movie', ['query' => $q, 'include_adult' => 'false'])['results'] ?? [])->take(12)->map(fn ($m) => [
            'id' => $m['id'], 'title' => $m['title'], 'year' => substr($m['release_date'] ?? '', 0, 4) ?: null,
            'poster' => $this->img($m['poster_path'] ?? null, 'w185'), 'overview' => Str::limit($m['overview'] ?? '', 140),
        ])->values()->all();
    }

    public function nowPlaying(int $limit = 8): array
    {
        return $this->ids('/movie/now_playing', $limit, fn ($m) => ($m['release_date'] ?? '9') <= now()->toDateString());
    }

    public function upcoming(int $limit = 4): array
    {
        return $this->ids('/movie/upcoming', $limit, fn ($m) => ($m['release_date'] ?? '') > now()->toDateString());
    }

    private function ids(string $path, int $limit, \Closure $filter): array
    {
        return collect($this->get($path, ['region' => 'US'])['results'] ?? [])
            ->filter(fn ($m) => ! empty($m['poster_path']) && ! empty($m['backdrop_path']) && ! ($m['adult'] ?? false) && $filter($m))
            ->take($limit)->pluck('id')->all();
    }

    /** Create/refresh a local movie from TMDB. Status is only set when given (so re-syncs keep curation). */
    public function import(int $tmdbId, ?string $status = null): Movie
    {
        $d = $this->get("/movie/{$tmdbId}", ['append_to_response' => 'videos,credits,release_dates']);

        $trailer = collect($d['videos']['results'] ?? [])->where('site', 'YouTube')->sortByDesc(fn ($v) => [$v['type'] === 'Trailer', $v['official'] ?? false, $v['size'] ?? 0])->first();
        $cast = collect($d['credits']['cast'] ?? [])->take(10)->map(fn ($c) => ['name' => $c['name'], 'character' => $c['character'] ?? null, 'photo' => $this->img($c['profile_path'] ?? null, 'w185')])->all();
        $director = collect($d['credits']['crew'] ?? [])->firstWhere('job', 'Director')['name'] ?? null;

        $attrs = [
            'title' => $d['title'], 'tagline' => $d['tagline'] ?: null, 'synopsis' => $d['overview'] ?: null,
            'genre' => collect($d['genres'] ?? [])->pluck('name')->take(3)->join(' / ') ?: null,
            'language' => $this->languageName($d['original_language'] ?? 'en'),
            'age_rating' => $this->certification($d['release_dates']['results'] ?? []),
            'duration_min' => max(1, (int) ($d['runtime'] ?: 100)), 'release_date' => $d['release_date'] ?: null,
            'score' => ($d['vote_count'] ?? 0) > 20 ? round($d['vote_average'], 1) : null,
            'poster_url' => $this->img($d['poster_path'] ?? null, 'w500'), 'backdrop_url' => $this->img($d['backdrop_path'] ?? null, 'w1280'),
            'trailer_url' => $trailer ? 'https://www.youtube.com/embed/'.$trailer['key'] : null,
            'director' => $director, 'cast' => $cast,
        ];
        $movie = Movie::firstOrNew(['tmdb_id' => $tmdbId]);
        if (! $movie->exists) $attrs['slug'] = $this->slug($d['title']);
        $movie->fill($attrs);
        if ($status) $movie->status = $status;
        elseif (! $movie->exists) $movie->status = 'coming_soon';
        $movie->save();

        return $movie;
    }

    /** TMDB gives UK/US classifications; show them as Kenya Film Classification Board (KFCB) equivalents. */
    private function certification(array $results): string
    {
        foreach (['KE', 'GB', 'US'] as $country) {
            $cert = collect(collect($results)->firstWhere('iso_3166_1', $country)['release_dates'] ?? [])->pluck('certification')->filter()->first();
            if (! $cert) continue;
            return match (strtoupper($cert)) {
                'GE', 'G', 'U', 'TV-G' => 'GE', 'PG', 'TV-PG' => 'PG',
                '13', '12', '12A', 'PG-13', '13+' => '13', '16', '15', 'R', '16+' => '16',
                '18', '18+', 'NC-17', 'R18' => '18', default => Str::limit($cert, 8, ''),
            };
        }
        return 'PG';
    }

    private function languageName(string $code): string
    {
        return ['en' => 'English', 'sw' => 'Swahili', 'fr' => 'French', 'es' => 'Spanish', 'hi' => 'Hindi', 'ko' => 'Korean', 'ja' => 'Japanese', 'zh' => 'Mandarin'][$code] ?? strtoupper($code);
    }

    private function slug(string $title): string
    {
        $s = $base = Str::slug($title) ?: 'movie'; $i = 2;
        while (Movie::where('slug', $s)->exists()) $s = $base.'-'.$i++;
        return $s;
    }
}
