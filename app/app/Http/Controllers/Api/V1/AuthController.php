<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\AuthFailure;
use App\Services\KeycloakAuth;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Native sign-in / sign-up for the mobile app (proxied to Keycloak so no browser redirect is needed). */
class AuthController extends Controller
{
    public function __construct(private KeycloakAuth $kc) {}

    public function login(Request $r): JsonResponse
    {
        $d = $r->validate(['email' => 'required|email', 'password' => 'required|string']);

        return $this->run(fn () => $this->kc->login($d['email'], $d['password']));
    }

    public function register(Request $r): JsonResponse
    {
        $d = $r->validate(['name' => 'required|string|min:2|max:80', 'email' => 'required|email|max:120', 'password' => 'required|string|min:8|max:100']);

        return $this->run(function () use ($d) {
            $this->kc->register($d['name'], $d['email'], $d['password']);

            return $this->kc->login($d['email'], $d['password']);
        }, 201);
    }

    public function refresh(Request $r): JsonResponse
    {
        $d = $r->validate(['refresh_token' => 'required|string']);

        return $this->run(fn () => $this->kc->refresh($d['refresh_token']));
    }

    public function logout(Request $r): JsonResponse
    {
        if ($t = $r->input('refresh_token')) {
            try { $this->kc->logout((string) $t); } catch (\Throwable) {}
        }

        return response()->json(['ok' => true]);
    }

    private function run(\Closure $fn, int $ok = 200): JsonResponse
    {
        try {
            return response()->json($fn(), $ok);
        } catch (AuthFailure $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'Could not reach the sign-in service. Try again.'], 503);
        }
    }
}
