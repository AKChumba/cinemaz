<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Booking extends Model
{
    protected $guarded = [];
    protected $casts = ['paid_at' => 'datetime', 'seat_ids' => 'array'];

    public function showtime() { return $this->belongsTo(Showtime::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function cashier() { return $this->belongsTo(User::class, 'cashier_id'); }
    public function seats() { return $this->hasMany(ShowtimeSeat::class); }
    public function tickets() { return $this->hasMany(Ticket::class); }
    public function payments() { return $this->hasMany(Payment::class); }
    public function promo() { return $this->belongsTo(PromoCode::class, 'promo_code_id'); }
}
