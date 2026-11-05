# Builds and OTA updates

EAS project: `@retr0265/r` (id in `apps/mobile/app.json` under `extra.eas.projectId`). Run EAS commands from `apps/mobile`.

## Profiles (`eas.json`)

| Profile | Channel | What it is |
|---|---|---|
| `development` | `development` | Dev client for `expo start`, internal install |
| `preview` | `preview` | Release build as an Android APK, internal install |
| `production` | `production` | Store build. The version code is bumped remotely (`autoIncrement`) |

All profiles set `EXPO_PUBLIC_CONVEX_URL` / `EXPO_PUBLIC_CONVEX_SITE_URL`, because `.env` is git-ignored and never uploaded. They point at the dev Convex deployment (`necessary-raven-815`) until there's a production deployment.

## Gradle memory

`apps/mobile/plugins/withGradleMemory.js` raises Gradle to a 4 GB heap and 1 GB metaspace. Release builds compile native code for four CPU types, and Expo's defaults (2 GB / 512 MB) ran out of metaspace.

## OTA updates (`expo-updates`)

- `runtimeVersion` uses the `fingerprint` policy. An update only reaches builds with the same native fingerprint, so changing native code or config (plugins, permissions, native packages) needs a new build, not an update.
- Builds check for an update on launch (`checkAutomatically: ON_LOAD`, no waiting) and again whenever the app comes back to the foreground (`components/UpdateBanner.tsx`). A downloaded update applies on the next launch. Until then a card offers **Restart** or **Later**. It's never shown inside a game room. Restart goes through `restartApp()` (`src/updates`), which closes the Convex socket before reloading: a reload leaves native sockets open, and the new JS runtime would otherwise get the old session's messages and crash with "Invalid start version".
- You › App version shows the channel and running update, with **Check for updates**.
- Helpers: `src/updates/index.ts` (`updatesActive`, `fetchLatestUpdate`). Updates are off in development builds, which load from Metro.

## Shipping

```sh
cd apps/mobile
eas build --profile preview --platform android   # new native build, in the cloud
eas build --profile preview --platform android --local --output r-preview.apk   # or on this machine
eas upload --platform android --build-path r-preview.apk   # share a local build
eas update --channel preview --message "What changed"   # JS-only change
```

`eas update` doesn't read the `env` block in `eas.json` (only builds do). It takes `EXPO_PUBLIC_*` values from the EAS environment named by `--environment`, so `EXPO_PUBLIC_CONVEX_URL` and `EXPO_PUBLIC_CONVEX_SITE_URL` must be set there (`eas env:create`) or exported in the shell. An update bundled without them crashes on launch, and expo-updates rolls the phone back to the build's own bundle.

If the EAS CLI can't reach `api.expo.dev` on this machine (Node connect timeouts), run it with `NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first"`.
