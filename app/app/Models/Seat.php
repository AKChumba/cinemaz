<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Seat extends Model
{
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['is_active' => 'boolean'];

    public function hall() { return $this->belongsTo(Hall::class); }
}
