<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ShowtimeSeat extends Model
{
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['held_until' => 'datetime'];

    public function seat() { return $this->belongsTo(Seat::class); }
    public function showtime() { return $this->belongsTo(Showtime::class); }
    public function booking() { return $this->belongsTo(Booking::class); }
}
