# Rupas Cinemaz: Movie Booking & Cinema Management

Platform for **Rupas Cinemaz, Eldoret** · built by **Kitocha Technologies**.
Laravel 13 · PHP 8.3+ · React + TypeScript (Inertia) · Tailwind · MariaDB · Redis · **Keycloak (OIDC)** · Safaricom Daraja (M-Pesa STK Push).

```
rupaz/
├─ app/                      Laravel application (customer site, admin portal, APIs)
├─ keycloak/                 rupas-cinemaz realm export (roles, clients, demo users)
└─ docker-compose.yml        Local MariaDB + Redis
```

## Foundation decision
Five candidate repos were inspected (SeatSync, Cinemat, Cinema+, and the "Showtime"/"Seat Scheduler" searches).
None was usable: SeatSync and Cinemat have **no license** (cannot be modified commercially), SeatSync's payment is a mock
and it has no QR tickets or staff roles, and Cinema+ (MIT) is MongoDB-based with no seat holds or transactions.
This is therefore a clean build; only *patterns* (hold table + row locking + audit trail) were borrowed, no code.

## Architecture in one page
| Concern | Implementation |
|---|---|
| Seat inventory | `showtime_seats`: one row per seat per showing, `UNIQUE(showtime_id, seat_id)`. Status `available → held → sold`. |
| Holds | `SeatHoldService`: transaction + `SELECT … FOR UPDATE` in id order, all-or-nothing, expiry (`SEAT_HOLD_MINUTES`, default 8). Scheduler releases expired holds every minute. |
| One inventory | Website and counter both go through `SeatHoldService` + `BookingService`. |
| Payments | `PaymentGateway` interface → `DarajaGateway`. Add a card gateway by implementing the interface. |
| M-Pesa safety | Secret callback path, **server-side STK Query verification** before trusting any callback, `receipt` and `checkout_request_id` unique, row-locked idempotent settle, amount check, polling + 1-minute sweeper for lost callbacks. |
| Tickets | Issued only inside `BookingService::finalizePaid` (one transaction, booking row locked). QR = `RC1.<code>.<HMAC>`; scan marks used under a row lock. |
| Late payment | If money arrives after the hold lapsed: seats are re-claimed if still free, otherwise booking → `needs_refund` (flagged on the dashboard). Never double-sold. |
| Auth | **Keycloak** authorization-code flow (Socialite). Roles come from Keycloak realm roles and re-sync every login. `Authorization: Bearer` JWTs (JWKS-verified) are accepted on `/api/v1/*` for future Android/iOS apps. |
| PWA | `manifest.webmanifest` + `sw.js` (installable, offline fallback, cached static assets). |

## Roles (Keycloak realm roles)
`super_admin` (everything) · `manager` (catalogue, pricing, reports, bookings, staff view) · `cashier` (counter sales, bookings) · `inspector` (QR scanner). Everyone else is a `customer`.

## Local setup
Requirements: PHP 8.3+ (with `pdo_mysql`, `gd`, `intl`, `mbstring`), Composer, Node 20+, Docker.

```bash
docker compose up -d                  # MariaDB :3307, Redis :6380
cd app
composer install && npm install --legacy-peer-deps
cp .env.example .env && php artisan key:generate
# set TICKET_SIGNING_KEY and MPESA_CALLBACK_TOKEN to long random strings (php -r 'echo bin2hex(random_bytes(32));')
php artisan migrate --seed            # 3 halls, 9 demo movies, 14 days of showtimes, demo sales
npm run build                         # or: npm run dev
php artisan serve                     # http://localhost:8000
php artisan queue:work &              # emails / SMS
php artisan schedule:work             # hold expiry + M-Pesa reconciliation (every minute)
```

### Keycloak
The app expects realm **`rupas-cinemaz`** on the shared Kitocha Keycloak server (`KEYCLOAK_BASE_URL`, default `http://localhost:8180`).
Import `keycloak/rupas-cinemaz-realm.json` (Admin console → Create realm → upload, or `POST /admin/realms`).
It defines the 5 roles, the confidential client `rupas-web` (redirect `…/auth/keycloak/callback`), a public PKCE client `rupas-mobile`
for future apps, and demo users (password `Passw0rd!`):

`admin@` · `manager@` · `cashier@` · `inspector@` · `customer@` + `rupascinemaz.test` (sign in with the *username*: admin, manager, …).

**For production:** change the client secret, remove the demo users, enable SSL (`sslRequired`), set real redirect URIs, set `KEYCLOAK_*` in `.env`.

### Movie data (TMDB)
Posters, backdrops, trailers, cast, director, runtime and ratings come from [The Movie Database](https://www.themoviedb.org). Put your **API Read Access Token** in `TMDB_API_READ_ACCESS_TOKEN` (never commit it).
```bash
php artisan tmdb:import                 # current releases -> Now Showing, upcoming -> Coming Soon
php artisan tmdb:import --id=27205      # add specific films by TMDB id
php artisan tmdb:import --refresh       # re-sync every linked film (keeps your Now Showing / Coming Soon curation)
```
Managers can also search and import a film from **Admin → Movies → Import from TMDB**. TMDB classifications are converted to Kenya Film Classification Board equivalents (GE, PG, 13, 16, 18); check these against the KFCB register before publishing. TMDB attribution is shown in the site footer, as their terms require. Without a token the seeder falls back to generated demo titles.

### M-Pesa (Daraja)
1. Create an app on <https://developer.safaricom.co.ke>, then fill `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`.
2. `MPESA_CALLBACK_URL` must be public **HTTPS** and end in `/api/mpesa/callback` (the secret `MPESA_CALLBACK_TOKEN` is appended automatically). For local demos use a tunnel (ngrok / Cloudflare Tunnel).
3. `MPESA_ENV=sandbox` (test shortcode 174379) or `production` once Go-Live is approved.

Without credentials the checkout answers "M-Pesa payments are not configured yet" and counter sales (cash) still work.

Quick check: `php artisan mpesa:check` verifies credentials and that the callback URL is public. Tunnel: `cloudflared tunnel --url http://localhost:8000`, then set `MPESA_CALLBACK_URL=https://<tunnel>/api/mpesa/callback` (quick tunnels change every run).

### Email / SMS
Email uses Laravel mail (`MAIL_*`; defaults to the log driver). SMS: `SMS_DRIVER=africastalking` with `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID`; default `log` writes SMS to `storage/logs`.

## Tests
```bash
cd app && php artisan test        # 52 tests: holds, double-booking, expiry, late payment, M-Pesa callbacks, idempotency, QR reuse, roles
```
Tests run on SQLite in memory with Daraja mocked via `Http::fake`. Row-lock behaviour was additionally verified on MariaDB with 12 parallel processes contending for one seat (exactly one succeeds).

## Deployment checklist
- `APP_ENV=production APP_DEBUG=false`, HTTPS everywhere, strong `APP_KEY`, `TICKET_SIGNING_KEY`, `MPESA_CALLBACK_TOKEN`.
- MariaDB 10.6+/11 and Redis; `QUEUE_CONNECTION=redis`, `CACHE_STORE=redis`, `SESSION_SECURE_COOKIE=true`.
- Run under Supervisor/systemd: `php artisan queue:work --tries=3`, and cron `* * * * * php artisan schedule:run`.
- `php artisan config:cache route:cache view:cache`, `npm run build`, point the web root at `app/public`.
- Put Keycloak behind HTTPS with its own production database (not `start-dev`).
- Camera QR scanning requires HTTPS on phones.

## Known limitations / next steps
- Daraja was run against the live **sandbox** (2026-12-20): OAuth, STK push, STK query, the public callback via a Cloudflare tunnel, and a forged-callback rejection all work. The sandbox has no real handset, so it ends in a failure code (1037/11): the **successful-payment, user-cancel and duplicate-callback paths are verified only with mocked HTTP tests**. Do one real small payment (or a handset with a sandbox profile) before go-live. Live testing found that Daraja returns `ResultCode 4999` ("still processing") with HTTP 200; this is treated as pending.
- Unpaid bookings can be resumed from My Bookings ("Complete payment") on any device while the seats are still held (the hold is extended by 8 minutes on resume); after that the seats are released and the customer reselects.
- Seat availability refreshes by 5-second polling, not websockets (Reverb can be added later).
- Card payments: interface ready, gateway not built.
- The logo is a text placeholder; film artwork comes from TMDB (generated posters only appear if an image fails to load). Replace with Rupas Cinemaz branding when supplied.
- Refunds are manual (bookings are flagged `needs_refund`; M-Pesa reversal API not integrated).

## Keycloak login theme

`keycloak/themes/rupas` is the sign-in / sign-up theme (flat dark card over an original auditorium illustration; `build-background.mjs` regenerates the SVG).
Install it with `sh keycloak/themes/install.sh [container]` (default `kitocha-keycloak`); the realm file already sets `loginTheme=rupas`.
The theme and realm live in the container filesystem of a `start-dev` Keycloak: recreate the container and you must re-import the realm and re-run the install script (or mount `keycloak/themes/rupas` at `/opt/keycloak/themes/rupas`).
Both `localhost:8000` and `127.0.0.1:8000` are registered redirect URIs, and login/registration form timeouts are 30 minutes.
