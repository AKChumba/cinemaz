# Releasing the mobile app (GitHub Actions → EAS → Google Play / App Store)

- `.github/workflows/ci.yml` typechecks the app on every push.
- `.github/workflows/mobile-preview.yml` (run by hand) builds an installable Android APK for testers.
- `.github/workflows/mobile-release.yml` runs when you push a tag `mobile-v*` (builds and submits both stores), or by hand
  from the Actions tab (pick iOS, Android or both, and whether to submit). Build numbers are incremented by EAS
  (`appVersionSource: remote`, `autoIncrement`).
- The same builds can be started from expo.dev with `npx eas-cli@latest workflow:run .eas/workflows/<file>.yml`.

## One-time setup

1. **GitHub secret `EXPO_TOKEN`**: expo.dev → Account settings → Access tokens → create one, then repo → Settings →
   Secrets and variables → Actions → New repository secret. The Expo project is `@alvankc/cinemaz` (already linked in `app.json`).
2. **Google Play**: create the app in Play Console (`com.kitocha.cinemaz`), upload the first build by hand, then add a service account
   key with `eas credentials -p android` (Google Service Account Key for Play Store Submissions). Later releases go through
   `eas submit` to the `internal` track (change it in `eas.json`).
3. **Apple**: `eas credentials -p ios` once, locally, then add an App Store Connect API key. Put the app's `ascAppId` under
   `submit.production.ios` in `eas.json` after creating the app in App Store Connect.
4. Never commit keystores, `.p8` files or service-account JSON.

## Releasing

```bash
# bump "version" in mobile/app.json, commit, then
git tag mobile-v1.0.0 && git push origin mobile-v1.0.0
```

## Configuration

`EXPO_PUBLIC_API_URL` is set per profile in `eas.json` (production server by default). Sign-in and sign-up run inside the app against
`/api/v1/auth`, so no Keycloak URL is needed in the app.
