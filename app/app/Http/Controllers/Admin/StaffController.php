<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Inertia\Inertia;

class StaffController extends Controller
{
    public function index()
    {
        $realm = config('services.keycloak.realms');

        return Inertia::render('Admin/Staff', [
            'staff' => User::whereIn('role', User::STAFF)->orderBy('role')->orderBy('name')->get(['id', 'name', 'email', 'role', 'updated_at']),
            'customers' => User::where('role', 'customer')->count(),
            // Identity and roles are managed centrally in Keycloak, not in this app.
            'keycloakUsers' => config('services.keycloak.base_url')."/admin/master/console/#/{$realm}/users",
        ]);
    }
}
