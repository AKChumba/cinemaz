<?php

namespace App\Http\Middleware;

use App\Models\Location;
use App\Support\LocationFilter;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'app' => ['name' => config('cinema.name')],
            'locations' => fn () => Location::where('is_active', true)->orderBy('name')->get(['id', 'name', 'city']),
            'selectedLocations' => fn () => LocationFilter::ids($request),
            'auth' => ['user' => $request->user()?->only('id', 'name', 'email', 'role')],
            'flash' => ['success' => fn () => $request->session()->get('success'), 'error' => fn () => $request->session()->get('error')],
        ];
    }
}
