<?php

namespace App\Services;

use App\Models\PromoCode;

class PromoService
{
    public function find(string $code, int $subtotal): PromoCode
    {
        $promo = PromoCode::where('code', strtoupper(trim($code)))->first();
        $ok = $promo && $promo->is_active
            && (! $promo->starts_at || $promo->starts_at->isPast())
            && (! $promo->ends_at || $promo->ends_at->isFuture())
            && (! $promo->max_uses || $promo->used_count < $promo->max_uses);
        if (! $ok) throw new BookingException('This promo code is not valid.');
        if ($subtotal < $promo->min_amount) {
            throw new BookingException('Minimum spend of KES '.number_format($promo->min_amount).' required for this code.');
        }
        return $promo;
    }

    public function discount(PromoCode $promo, int $subtotal): int
    {
        $d = $promo->type === 'percent' ? intdiv($subtotal * min($promo->value, 100), 100) : $promo->value;
        return min($d, $subtotal);
    }
}
