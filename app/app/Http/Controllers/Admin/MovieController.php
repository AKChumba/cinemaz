<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Movie;
use App\Services\TmdbService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class MovieController extends Controller
{
    private function rules(): array
    {
        return ['title' => 'required|string|max:160', 'synopsis' => 'nullable|string|max:3000', 'genre' => 'nullable|string|max:80',
            'language' => 'required|string|max:40', 'age_rating' => 'required|string|max:8', 'duration_min' => 'required|integer|min:1|max:400',
            'release_date' => 'nullable|date', 'score' => 'nullable|numeric|min:0|max:10', 'poster_url' => 'nullable|string|max:500',
            'backdrop_url' => 'nullable|string|max:500', 'trailer_url' => 'nullable|url|max:500', 'status' => 'required|in:now_showing,coming_soon,archived'];
    }

    public function index()
    {
        return Inertia::render('Admin/Resource', [
            'title' => 'Movies', 'base' => '/admin/movies', 'singular' => 'movie', 'tmdb' => app(TmdbService::class)->enabled(),
            'columns' => [['key' => 'title', 'label' => 'Title'], ['key' => 'genre', 'label' => 'Genre'], ['key' => 'duration_min', 'label' => 'Min'], ['key' => 'age_rating', 'label' => 'Rated'], ['key' => 'status', 'label' => 'Status', 'badge' => true]],
            'rows' => Movie::orderBy('status', 'desc')->orderBy('title')->get(),
            'fields' => [
                ['name' => 'title', 'label' => 'Title', 'type' => 'text'],
                ['name' => 'synopsis', 'label' => 'Synopsis', 'type' => 'textarea'],
                ['name' => 'genre', 'label' => 'Genre', 'type' => 'text'], ['name' => 'language', 'label' => 'Language', 'type' => 'text', 'default' => 'English'],
                ['name' => 'age_rating', 'label' => 'Age rating', 'type' => 'text', 'default' => 'PG'], ['name' => 'duration_min', 'label' => 'Duration (min)', 'type' => 'number'],
                ['name' => 'release_date', 'label' => 'Release date', 'type' => 'date'], ['name' => 'score', 'label' => 'Score (0-10)', 'type' => 'number', 'step' => '0.1'],
                ['name' => 'poster_url', 'label' => 'Poster URL', 'type' => 'text'], ['name' => 'backdrop_url', 'label' => 'Backdrop URL', 'type' => 'text'],
                ['name' => 'trailer_url', 'label' => 'Trailer (YouTube embed URL)', 'type' => 'text'],
                ['name' => 'status', 'label' => 'Status', 'type' => 'select', 'default' => 'coming_soon', 'options' => [['now_showing', 'Now showing'], ['coming_soon', 'Coming soon'], ['archived', 'Archived']]],
            ],
        ]);
    }

    public function tmdbSearch(Request $r, TmdbService $tmdb)
    {
        $q = trim((string) $r->query('q'));
        return response()->json($q === '' ? [] : $tmdb->search($q));
    }

    public function import(Request $r, TmdbService $tmdb)
    {
        $d = $r->validate(['tmdb_id' => 'required|integer', 'status' => 'required|in:now_showing,coming_soon']);
        $m = $tmdb->import($d['tmdb_id'], $d['status']);
        return back()->with('success', "\"{$m->title}\" imported from TMDB with poster, backdrop, trailer and cast.");
    }

    public function store(Request $r)
    {
        $d = $r->validate($this->rules());
        $d['slug'] = $this->slug($d['title']);
        Movie::create($d);
        return back()->with('success', 'Movie added.');
    }

    public function update(Request $r, Movie $movie)
    {
        $movie->update($r->validate($this->rules()));
        return back()->with('success', 'Movie updated.');
    }

    public function destroy(Movie $movie)
    {
        if ($movie->showtimes()->exists()) {
            $movie->update(['status' => 'archived']);
            return back()->with('success', 'Movie has showtimes, so it was archived instead of deleted.');
        }
        $movie->delete();
        return back()->with('success', 'Movie deleted.');
    }

    private function slug(string $t): string
    {
        $s = $base = Str::slug($t); $i = 2;
        while (Movie::where('slug', $s)->exists()) $s = $base.'-'.$i++;
        return $s;
    }
}
