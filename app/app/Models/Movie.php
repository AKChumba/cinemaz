<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Movie extends Model
{
    protected $guarded = [];
    protected $casts = ['release_date' => 'date', 'score' => 'float', 'cast' => 'array'];

    public function showtimes() { return $this->hasMany(Showtime::class); }
}
