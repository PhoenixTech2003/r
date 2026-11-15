# Setup and configuration

## Convex environment variables

Set with `pnpm exec convex env set NAME value` from `packages/backend`.

| Variable | Needed for | Notes |
|---|---|---|
| `BETTER_AUTH_SECRET` | Sign-in | Any long random string: `openssl rand -base64 32` |
| `DEEPSEEK_API_KEY` | Question generation | Without it, rooms use the hand-written fallback questions |
| `AGORA_APP_ID` | Video calls | From the Agora console. The project must have an app certificate enabled |
| `AGORA_APP_CERTIFICATE` | Video calls | Used only on the server to sign tokens |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in | Redirect URI: `https://<deployment>.convex.site/api/auth/callback/google` |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_APP_BUNDLE_IDENTIFIER` | Apple sign-in | Bundle id is `com.r.app` unless you change `app.json` |

## App environment variables

`apps/mobile/.env` (copy from `.env.example`):

- `EXPO_PUBLIC_CONVEX_URL`: the `.convex.cloud` URL
- `EXPO_PUBLIC_CONVEX_SITE_URL`: the same deployment's `.convex.site` URL (Better Auth runs there)

## Push notifications

Push uses the Expo project id in `app.json` (`expo.extra.eas.projectId`, project `@retr0265/r`). Android push also needs FCM credentials uploaded to EAS (`eas credentials`). Builds and OTA updates are in [releases.md](releases.md). Push only works in a development or store build on a real device.

## Native builds

The app uses native modules (Agora, Better Auth secure storage, notifications), so it runs in a development build, not Expo Go: `pnpm ios` / `pnpm android` in `apps/mobile`, or `eas build --profile development`.
