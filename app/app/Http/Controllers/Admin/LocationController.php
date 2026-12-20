<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Location;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class LocationController extends Controller
{
    private function rules(): array
    {
        return ['name' => 'required|string|max:80', 'city' => 'nullable|string|max:80', 'address' => 'nullable|string|max:160',
            'phone' => 'nullable|string|max:30', 'is_active' => 'boolean'];
    }

    public function index()
    {
        return Inertia::render('Admin/Resource', [
            'title' => 'Locations', 'base' => '/admin/locations', 'singular' => 'location', 'deleteLabel' => 'Close',
            'columns' => [['key' => 'name', 'label' => 'Location'], ['key' => 'city', 'label' => 'Town'], ['key' => 'address', 'label' => 'Address'],
                ['key' => 'halls_count', 'label' => 'Halls'], ['key' => 'is_active', 'label' => 'Open', 'bool' => true]],
            'rows' => Location::withCount('halls')->orderBy('name')->get(),
            'fields' => [
                ['name' => 'name', 'label' => 'Location name', 'type' => 'text'], ['name' => 'city', 'label' => 'Town / city', 'type' => 'text'],
                ['name' => 'address', 'label' => 'Address', 'type' => 'text'], ['name' => 'phone', 'label' => 'Phone', 'type' => 'text'],
                ['name' => 'is_active', 'label' => 'Open to customers', 'type' => 'checkbox', 'default' => true],
            ],
        ]);
    }

    public function store(Request $r)
    {
        $d = $r->validate($this->rules());
        $d['slug'] = $this->slug($d['name']);
        Location::create($d);
        return back()->with('success', 'Location added. Create its halls next.');
    }

    public function update(Request $r, Location $location)
    {
        $location->update($r->validate($this->rules()));
        return back()->with('success', 'Location updated.');
    }

    public function destroy(Location $location)
    {
        $location->update(['is_active' => false]);   // history stays intact; the location just disappears from the customer site
        return back()->with('success', 'Location closed to customers.');
    }

    private function slug(string $name): string
    {
        $base = Str::slug($name) ?: 'location'; $slug = $base; $i = 2;
        while (Location::where('slug', $slug)->exists()) $slug = $base.'-'.$i++;
        return $slug;
    }
}
