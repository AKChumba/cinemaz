<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cookie;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Facades\Socialite;

/** Authentication is delegated to Keycloak (OIDC authorization-code flow). No local passwords exist. */
class AuthController extends Controller
{
    /** Redirect URI follows the host the visitor is on (localhost vs 127.0.0.1), so the session cookie is always sent back. */
    private function driver()
    {
        return Socialite::driver('keycloak')->redirectUrl(url('/auth/keycloak/callback'))->scopes(['openid', 'profile', 'email']);
    }

    public function redirect(Request $request)
    {
        if ($request->query('intended')) {
            $to = $request->query('intended');
            if (str_starts_with($to, '/') && ! str_starts_with($to, '//')) $request->session()->put('url.intended', $to);
        }
        return $this->driver()->redirect();
    }

    public function register(Request $request)
    {
        // Keycloak's own registration page, then straight back through the normal login flow.
        $url = $this->driver()->redirect()->getTargetUrl();
        return redirect()->away(str_replace('/auth?', '/registrations?', $url));
    }

    public function callback(Request $request)
    {
        if ($request->has('error')) {      // user cancelled, or Keycloak timed the form out
            return $this->failed('Sign-in was not completed. Please try again.');
        }
        try {
            $kc = $this->driver()->user();
        } catch (InvalidStateException|\GuzzleHttp\Exception\GuzzleException) {
            // Stale or duplicate callback (second tab, back button, expired session). Restart once automatically.
            return $this->failed('Your sign-in session expired. Please sign in again.', retry: ! $request->cookie('kc_retry'));
        }
        $role = $this->roleFromToken($kc->accessTokenResponseBody['access_token'] ?? '');

        $user = User::where('keycloak_id', $kc->getId())->first()
            ?? User::where('email', $kc->getEmail())->first() ?? new User;
        $user->fill([
            'keycloak_id' => $kc->getId(),
            'name' => $kc->getName() ?: $kc->getNickname() ?: $kc->getEmail(),
            'email' => $kc->getEmail(),
            'role' => $role,                    // Keycloak is the source of truth for roles
        ])->save();

        Auth::login($user, true);
        $request->session()->regenerate();
        $request->session()->put('kc_id_token', $kc->accessTokenResponseBody['id_token'] ?? null);

        return redirect()->intended($user->isStaff() ? '/admin' : '/');
    }

    private function failed(string $message, bool $retry = false)
    {
        if ($retry) {
            Cookie::queue('kc_retry', '1', 2);          // one automatic retry per 2 minutes, avoids loops
            return redirect('/login');
        }
        return redirect('/')->with('error', $message);
    }

    public function logout(Request $request)
    {
        $idToken = $request->session()->get('kc_id_token');
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        $q = http_build_query(array_filter([
            'post_logout_redirect_uri' => url('/'), 'client_id' => config('services.keycloak.client_id'), 'id_token_hint' => $idToken,
        ]));
        return \Inertia\Inertia::location(config('services.keycloak.base_url').'/realms/'.config('services.keycloak.realms').'/protocol/openid-connect/logout?'.$q);
    }

    /** Highest-privilege realm role in the access token wins. */
    private function roleFromToken(string $jwt): string
    {
        $claims = json_decode(base64_decode(strtr(explode('.', $jwt)[1] ?? '', '-_', '+/')), true) ?: [];
        $roles = $claims['realm_access']['roles'] ?? [];
        foreach (User::ROLES as $r) {            // ordered by privilege
            if (in_array($r, $roles, true)) return $r;
        }
        return 'customer';
    }
}
