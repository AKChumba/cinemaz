<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

/** Server-side Keycloak calls for the mobile app's native sign-in / sign-up forms. The client secret never leaves the server. */
class KeycloakAuth
{
    private function realmUrl(): string
    {
        return rtrim(config('services.keycloak.base_url'), '/').'/realms/'.config('services.keycloak.realms');
    }

    private function adminUrl(): string
    {
        return rtrim(config('services.keycloak.admin_url'), '/').'/admin/realms/'.config('services.keycloak.realms');
    }

    private function token(array $form): \Illuminate\Http\Client\Response
    {
        return Http::asForm()->timeout(15)->post($this->realmUrl().'/protocol/openid-connect/token', $form + [
            'client_id' => config('services.keycloak.client_id'),
            'client_secret' => config('services.keycloak.client_secret'),
        ]);
    }

    /** @return array{access_token:string,refresh_token:string,expires_in:int} */
    public function login(string $email, string $password): array
    {
        $r = $this->token(['grant_type' => 'password', 'username' => $email, 'password' => $password, 'scope' => 'openid profile email']);
        if ($r->failed()) {
            $desc = (string) $r->json('error_description');
            throw new AuthFailure(str_contains($desc, 'not fully set up')
                ? 'This account needs a one-time setup. Ask an administrator to reset your password.'
                : 'Wrong email or password.');
        }

        return $this->shape($r->json());
    }

    /** @return array{access_token:string,refresh_token:string,expires_in:int} */
    public function refresh(string $refreshToken): array
    {
        $r = $this->token(['grant_type' => 'refresh_token', 'refresh_token' => $refreshToken]);
        if ($r->failed()) {
            throw new AuthFailure('Your session has expired. Please sign in again.');
        }

        return $this->shape($r->json());
    }

    public function logout(string $refreshToken): void
    {
        Http::asForm()->timeout(10)->post($this->realmUrl().'/protocol/openid-connect/logout', [
            'client_id' => config('services.keycloak.client_id'),
            'client_secret' => config('services.keycloak.client_secret'),
            'refresh_token' => $refreshToken,
        ]);
    }

    /** Creates a customer account (the realm's default role is assigned by Keycloak). */
    public function register(string $name, string $email, string $password): void
    {
        $sa = Http::asForm()->timeout(15)->post(rtrim(config('services.keycloak.admin_url'), '/').'/realms/master/protocol/openid-connect/token', [
            'grant_type' => 'client_credentials',
            'client_id' => config('services.keycloak.admin_client_id'),
            'client_secret' => config('services.keycloak.admin_client_secret'),
        ]);
        if ($sa->failed()) {
            throw new AuthFailure('Sign-up is temporarily unavailable. Please try again later.');
        }
        $parts = preg_split('/\s+/', trim($name), 2);
        $r = Http::withToken($sa->json('access_token'))->timeout(15)->post($this->adminUrl().'/users', [
            'username' => $email, 'email' => $email, 'enabled' => true, 'emailVerified' => false,
            'firstName' => $parts[0], 'lastName' => $parts[1] ?? '',
            'credentials' => [['type' => 'password', 'value' => $password, 'temporary' => false]],
        ]);
        if ($r->status() === 409) {
            throw new AuthFailure('An account with this email already exists. Try signing in.');
        }
        if ($r->failed()) {
            throw new AuthFailure($r->status() === 400 ? 'That password is not accepted. Use at least 8 characters.' : 'Sign-up is temporarily unavailable. Please try again later.');
        }
    }

    private function shape(array $j): array
    {
        return ['access_token' => $j['access_token'], 'refresh_token' => $j['refresh_token'] ?? '', 'expires_in' => (int) ($j['expires_in'] ?? 300)];
    }
}
