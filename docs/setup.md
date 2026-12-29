# Setup and configuration

## Convex environment variables

Set with `pnpm exec convex env set NAME value` from `packages/backend`.

| Variable | Needed for | Notes |
|---|---|---|
| `BETTER_AUTH_SECRET` | Sign-in | Any long random string: `openssl rand -base64 32` |
| `DEEPSEEK_API_KEY` | Question generation | Without it, rooms use the hand-written fallback questions |
| `AGORA_APP_ID` | Video calls | From the Agora console. The project must have an app certificate enabled |
| `AGORA_APP_CERTIFICATE` | Video calls | Used only on the server to sign tokens |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in | Redirect URIs: `https://<deployment>.convex.site/api/auth/callback/google` (mobile) and `https://<web-domain>/api/auth/callback/google` (web PWA) |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_APP_BUNDLE_IDENTIFIER` | Apple sign-in | Bundle id is `com.r.app` unless you change `app.json` |
| `SITE_URL`, `TRUSTED_ORIGINS` | Web PWA auth | Production web URL (e.g. `https://r.example.com`) and optional comma-separated preview origins |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push | Generate with `pnpm dlx web-push generate-vapid-keys`; subject is e.g. `mailto:you@example.com` |

## App environment variables

`apps/mobile/.env` (copy from `.env.example`):

- `EXPO_PUBLIC_CONVEX_URL`: the `.convex.cloud` URL
- `EXPO_PUBLIC_CONVEX_SITE_URL`: the same deployment's `.convex.site` URL (Better Auth runs there)

`apps/web/.env.local` (copy from `apps/web/.env.example`):

- `NEXT_PUBLIC_CONVEX_URL`: the `.convex.cloud` URL
- `NEXT_PUBLIC_CONVEX_SITE_URL`: the same deployment's `.convex.site` URL
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: same public key set on Convex for Web Push
- `NEXT_PUBLIC_APPLE_WEB_SIGNIN`: optional `"1"` to show Apple Sign-In on web

## Push notifications

For Web Push, deploy the Convex Node action with all three VAPID variables, then deploy the web app with the matching public key. Check delivery in [Settings → Notifications](web-pwa.md) using **Send test notification**.

Mobile push uses the Expo project id in `app.json` (`expo.extra.eas.projectId`, project `@retr0265/r`). Android push also needs FCM credentials uploaded to EAS (`eas credentials`). Builds and OTA updates are in [releases.md](releases.md). Mobile push requires a development or store build on a real device.

## Native builds

The app uses native modules (Agora, Skia, Better Auth secure storage, notifications), so it runs in a development build, not Expo Go: `pnpm ios` / `pnpm android` in `apps/mobile`, or `eas build --profile development`.
