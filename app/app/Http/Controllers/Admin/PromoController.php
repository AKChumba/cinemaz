<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PromoCode;
use Illuminate\Http\Request;
use Inertia\Inertia;

class PromoController extends Controller
{
    private function rules(?int $id = null): array
    {
        return ['code' => 'required|alpha_dash|max:30|unique:promo_codes,code,'.$id, 'name' => 'required|string|max:120',
            'type' => 'required|in:percent,fixed', 'value' => 'required|integer|min:1|max:100000', 'min_amount' => 'nullable|integer|min:0',
            'max_uses' => 'nullable|integer|min:1', 'starts_at' => 'nullable|date', 'ends_at' => 'nullable|date|after_or_equal:starts_at', 'is_active' => 'boolean'];
    }

    public function index()
    {
        return Inertia::render('Admin/Resource', [
            'title' => 'Promotions', 'base' => '/admin/promos', 'singular' => 'promo code',
            'columns' => [['key' => 'code', 'label' => 'Code'], ['key' => 'name', 'label' => 'Campaign'], ['key' => 'type', 'label' => 'Type'], ['key' => 'value', 'label' => 'Value'],
                ['key' => 'used_count', 'label' => 'Used'], ['key' => 'is_active', 'label' => 'Active', 'bool' => true]],
            'rows' => PromoCode::latest()->get(),
            'fields' => [
                ['name' => 'code', 'label' => 'Code', 'type' => 'text'], ['name' => 'name', 'label' => 'Campaign name', 'type' => 'text'],
                ['name' => 'type', 'label' => 'Discount type', 'type' => 'select', 'default' => 'percent', 'options' => [['percent', 'Percent off'], ['fixed', 'Fixed KES off']]],
                ['name' => 'value', 'label' => 'Value (% or KES)', 'type' => 'number'], ['name' => 'min_amount', 'label' => 'Minimum spend (KES)', 'type' => 'number', 'default' => 0],
                ['name' => 'max_uses', 'label' => 'Max uses (blank = unlimited)', 'type' => 'number'],
                ['name' => 'starts_at', 'label' => 'Starts', 'type' => 'datetime'], ['name' => 'ends_at', 'label' => 'Ends', 'type' => 'datetime'],
                ['name' => 'is_active', 'label' => 'Active', 'type' => 'checkbox', 'default' => true],
            ],
        ]);
    }

    public function store(Request $r)
    {
        $d = $r->validate($this->rules());
        $d['code'] = strtoupper($d['code']);
        PromoCode::create($d);
        return back()->with('success', 'Promo created.');
    }

    public function update(Request $r, PromoCode $promo)
    {
        $d = $r->validate($this->rules($promo->id));
        $d['code'] = strtoupper($d['code']);
        $promo->update($d);
        return back()->with('success', 'Promo updated.');
    }

    public function destroy(PromoCode $promo)
    {
        $promo->update(['is_active' => false]);
        return back()->with('success', 'Promo deactivated.');
    }
}
