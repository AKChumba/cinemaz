# Cinemaz

Movie ticket booking and cinema management for one or many locations, by [Kitocha Technologies](https://kitocha.com).

Customers pick one or more locations, choose seats on a live map, pay with M-Pesa and get QR tickets by SMS and email. Staff run counter sales, ticket scanning, pricing and reports from an admin portal.

Laravel 13 · React + TypeScript (Inertia) · Tailwind · MariaDB · Keycloak sign-in · Safaricom Daraja (M-Pesa STK Push).

```
app/                Laravel application (customer site, admin portal, APIs)
mobile/             Customer mobile app (Expo, React Native, TypeScript)
keycloak/           Realm export (roles, clients) and the sign-in theme
docker-compose.yml  Local MariaDB + Redis
```

## Features
- **Locations:** each location has its own halls and showtimes. Customers can select several at once; cashiers and inspectors can be tied to one location.
- **Booking:** reserved seating with temporary holds, promo codes, resume an unpaid booking from My Bookings.
- **Payments:** M-Pesa STK Push, verified server-side before tickets are issued. A card gateway can be added behind the same interface.
- **Tickets:** signed QR codes, single use, checked at the door with the in-browser scanner.
- **Admin:** movies (TMDB import), locations, halls and seat layouts, showtimes and pricing, counter sales, bookings, promotions, reports, staff.

## How it stays correct
| Concern | Approach |
|---|---|
| Double booking | One `showtime_seats` row per seat per showing with a unique constraint. Holds use a transaction and row locks, all-or-nothing, and expire after `SEAT_HOLD_MINUTES`. |
| One inventory | The website and the counter use the same hold and booking services. |
| M-Pesa safety | Secret callback path, every callback confirmed with an STK Query, unique receipts, idempotent settling, amount check, and a sweeper for lost callbacks. |
| Late payment | Seats are re-claimed if still free, otherwise the booking is flagged `needs_refund`. Never sold twice. |
| Auth | Keycloak (OIDC). Roles `super_admin`, `manager`, `cashier`, `inspector`; everyone else is a customer. Bearer JWTs are accepted on `/api/v1/*` for future mobile apps. |

## Local setup
Needs PHP 8.4+, Composer, Node 20+, Docker and a Keycloak server.

```bash
docker compose up -d                       # MariaDB :3307, Redis :6380
cd app
composer install && npm install --legacy-peer-deps
cp .env.example .env && php artisan key:generate
# set TICKET_SIGNING_KEY and MPESA_CALLBACK_TOKEN to long random strings:
#   php -r 'echo bin2hex(random_bytes(32));'
php artisan migrate --seed                 # 3 demo locations, halls, movies, showtimes
npm run build && php artisan serve         # http://localhost:8000
php artisan queue:work                     # emails and SMS
php artisan schedule:work                  # hold expiry and M-Pesa reconciliation
```

Sign-in: import `keycloak/cinemaz-realm.json` into Keycloak and point `KEYCLOAK_*` in `.env` at it. The import creates demo users (`admin`, `manager`, `cashier`, `inspector`, `customer`) with a **known demo password and client secret, for local use only**. Never import it as-is into production.

## Mobile app
Browse films, pick seats, pay with M-Pesa and keep QR tickets on the phone. It talks to the `/api/v1` endpoints and signs in through Keycloak (public client `cinemaz-mobile`, PKCE).

```bash
cd mobile && npm install
cp .env.example .env     # EXPO_PUBLIC_API_URL / EXPO_PUBLIC_KEYCLOAK_ISSUER (default: production)
npx expo start           # scan with a development build; sign-in needs the cinemaz:// scheme
```
Sign-in uses the `cinemaz://` redirect, so test it in a development build (`npx expo run:android`) rather than Expo Go.

## Configuration
**Movie data (TMDB):** set `TMDB_API_READ_ACCESS_TOKEN`, then `php artisan tmdb:import` (or **Admin → Movies → Import from TMDB**). TMDB ratings are mapped to Kenyan classifications; check them before publishing.

**M-Pesa:** set `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_PASSKEY`, `MPESA_SHORTCODE`, and `MPESA_ENV` (`sandbox` or `production`). `MPESA_CALLBACK_URL` must be public HTTPS ending in `/api/mpesa/callback`. `php artisan mpesa:check` verifies all of it.

**Email / SMS:** standard Laravel `MAIL_*`. SMS uses Africa's Talking (`SMS_DRIVER=africastalking`, `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID`); the default `log` driver writes messages to the log.

## Tests and CI
```bash
cd app && php artisan test
```
Tests cover holds, double booking, expiry, late payment, M-Pesa callbacks, QR reuse, roles and locations, on in-memory SQLite with Daraja mocked. GitHub Actions runs the tests, a TypeScript check, the frontend build and a secret scan on every push.

## Production
- `APP_ENV=production`, `APP_DEBUG=false`, HTTPS, and strong values for `APP_KEY`, `TICKET_SIGNING_KEY` and `MPESA_CALLBACK_TOKEN`.
- Run `php artisan queue:work` as a service and `php artisan schedule:run` every minute from cron.
- `php artisan config:cache route:cache view:cache`, `npm run build`, web root at `app/public`.

## Known limitations
- Daraja has been run against the sandbox (OAuth, push, query, callback). The sandbox has no handset, so successful payment, cancellation and duplicate callbacks are covered by mocked tests only. Make one small real payment before go-live.
- Refunds are manual (bookings are flagged `needs_refund`); card payments are not built.
- The logo is a text placeholder until the official one is supplied.
