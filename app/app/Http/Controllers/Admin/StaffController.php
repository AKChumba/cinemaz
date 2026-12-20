<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Location;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;

class StaffController extends Controller
{
    public function index()
    {
        $realm = config('services.keycloak.realms');

        return Inertia::render('Admin/Staff', [
            'staff' => User::whereIn('role', User::STAFF)->orderBy('role')->orderBy('name')->get(['id', 'name', 'email', 'role', 'location_id', 'updated_at']),
            'locations' => Location::orderBy('name')->get(['id', 'name']),
            'customers' => User::where('role', 'customer')->count(),
            // Identity and roles are managed centrally in Keycloak, not in this app.
            'keycloakUsers' => config('services.keycloak.base_url')."/admin/master/console/#/{$realm}/users",
        ]);
    }

    /** Tie a cashier or inspector to one location (blank = works at every location). */
    public function location(Request $r, User $user)
    {
        abort_unless($user->isStaff(), 404);
        $d = $r->validate(['location_id' => 'nullable|exists:locations,id']);
        $user->update(['location_id' => $d['location_id'] ?? null]);

        return back()->with('success', 'Staff location updated.');
    }
}
