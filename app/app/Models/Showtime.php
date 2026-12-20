<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Showtime extends Model
{
    protected $guarded = [];
    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime'];

    public function movie() { return $this->belongsTo(Movie::class); }
    public function hall() { return $this->belongsTo(Hall::class); }
    public function seats() { return $this->hasMany(ShowtimeSeat::class); }
}
