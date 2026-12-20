<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    public const ROLES = ['super_admin', 'manager', 'cashier', 'inspector', 'customer'];
    public const STAFF = ['super_admin', 'manager', 'cashier', 'inspector'];

    protected $guarded = [];

    public function location() { return $this->belongsTo(Location::class); }

    public function isStaff(): bool { return in_array($this->role, self::STAFF, true); }

    public function hasRole(string ...$roles): bool
    {
        return $this->role === 'super_admin' || in_array($this->role, $roles, true);
    }
}
