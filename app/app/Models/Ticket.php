<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Ticket extends Model
{
    protected $guarded = [];
    protected $casts = ['used_at' => 'datetime'];

    public function booking() { return $this->belongsTo(Booking::class); }
    public function showtimeSeat() { return $this->belongsTo(ShowtimeSeat::class); }
}
