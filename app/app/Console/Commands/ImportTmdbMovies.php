<?php

namespace App\Console\Commands;

use App\Models\Movie;
use App\Services\TmdbService;
use Illuminate\Console\Command;

class ImportTmdbMovies extends Command
{
    protected $signature = 'tmdb:import {--now-playing=8 : Current releases to mark Now Showing} {--upcoming=4 : Upcoming releases to mark Coming Soon} {--id=* : Specific TMDB ids} {--refresh : Re-sync all movies already linked to TMDB}';
    protected $description = 'Import or refresh real movie data (posters, backdrops, trailers, cast) from TMDB';

    public function handle(TmdbService $tmdb): int
    {
        if (! $tmdb->enabled()) { $this->error('Set TMDB_API_READ_ACCESS_TOKEN in .env first.'); return self::FAILURE; }

        if ($this->option('refresh')) {
            Movie::whereNotNull('tmdb_id')->each(fn ($m) => $this->line('↻ '.$tmdb->import($m->tmdb_id)->title));
            return self::SUCCESS;
        }
        $jobs = [];
        foreach ($tmdb->nowPlaying((int) $this->option('now-playing')) as $id) $jobs[] = [$id, 'now_showing'];
        foreach ($tmdb->upcoming((int) $this->option('upcoming')) as $id) $jobs[] = [$id, 'coming_soon'];
        foreach ($this->option('id') as $id) $jobs[] = [(int) $id, null];

        foreach ($jobs as [$id, $status]) {
            $m = $tmdb->import($id, $status);
            $this->line("✓ {$m->title} ({$m->status})");
        }
        return self::SUCCESS;
    }
}
