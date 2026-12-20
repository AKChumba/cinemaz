<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/** Bearer-token auth for future native apps: validates Keycloak-issued JWTs against the realm JWKS. */
class KeycloakJwt
{
    public function handle(Request $request, Closure $next)
    {
        $token = $request->bearerToken();
        abort_unless($token, 401, 'Missing bearer token');
        $realmUrl = rtrim(config('services.keycloak.base_url'), '/').'/realms/'.config('services.keycloak.realms');
        try {
            $jwks = Cache::remember('kc_jwks', 600, fn () => Http::get($realmUrl.'/protocol/openid-connect/certs')->throw()->json());
            $claims = JWT::decode($token, JWK::parseKeySet($jwks, 'RS256'));
        } catch (\Throwable) {
            abort(401, 'Invalid token');
        }
        abort_unless(($claims->iss ?? null) === $realmUrl, 401, 'Wrong issuer');

        $roles = $claims->realm_access->roles ?? [];
        $role = collect(User::ROLES)->first(fn ($r) => in_array($r, $roles, true)) ?? 'customer';
        $user = User::updateOrCreate(['keycloak_id' => $claims->sub], [
            'name' => $claims->name ?? ($claims->preferred_username ?? 'Customer'),
            'email' => $claims->email ?? ($claims->sub.'@users.invalid'), 'role' => $role,
        ]);
        $request->setUserResolver(fn () => $user);

        return $next($request);
    }
}
