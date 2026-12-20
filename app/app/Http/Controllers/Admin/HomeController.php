<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class HomeController extends Controller
{
    public function __invoke(Request $request)
    {
        return redirect(match ($request->user()->role) {
            'cashier' => '/admin/counter', 'inspector' => '/admin/scanner', default => '/admin/dashboard',
        });
    }
}
