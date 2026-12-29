# Web and PWA (`apps/web`)

The web app lives in `apps/web` as a standalone **Next.js (App Router)** Progressive Web App designed to deploy on **Vercel**, sharing `packages/backend` (Convex) and `packages/shared` (categories, product limits, theme colors, SVG scenes, and icon paths). It is the primary way iOS users access R, and also supports Android Chrome and desktop browsers.

## Architecture highlights

- **Same-origin auth proxy:** `src/app/api/auth/[...all]/route.ts` uses `convexBetterAuthNextJs` from `@convex-dev/better-auth/nextjs` to proxy Better Auth requests through Next.js on the same origin as the PWA. Session cookies stay first-party, avoiding iOS Safari ITP cookie issues in standalone mode.
- **Presence:** Uses `@convex-dev/presence/react` (browser `visibilitychange` + `beforeunload` heartbeats) for both global `"app"` online status and per-room presence.
- **Video calls:** `src/hooks/useAgoraCall.ts`, `src/lib/callSession.ts`, and `src/components/room/VideoTiles.tsx` use `agora-rtc-sdk-ng` (dynamically imported client-side) with the exact same Convex token action (`convex/agora.ts`).
  - Handles browser camera/microphone permission recovery, `AgoraRTC.onAutoplayFailed` and `audio-context-state-changed` audio unlock/resume, multi-camera flip (`getCameras()` + `setDevice`), and token renewal.
  - Syncs `navigator.mediaSession` while a call is active (metadata, `playing` state, mic/camera active indicators, and `togglemicrophone` / `togglecamera` controls on supporting browsers) to improve Android Chrome background audio continuity.
  - Pauses local camera capture (`setEnabled(false)`) when a mobile/touch PWA moves to the background and restores or re-acquires local tracks, replays stalled remote audio, and automatically rejoins if Agora disconnected while suspended (`visibilitychange`, `pageshow`, and `online`). Note that iOS standalone PWAs still suspend WebKit in the background at the OS level, so on iOS this provides fast foreground recovery rather than continuous background audio.
- **Screen Wake Lock:** `src/hooks/useWakeLock.ts` acquires a screen wake lock while in a room lobby or live game and re-acquires it when returning to the tab.
- **Web UX adaptations:**
  - Day / month / year select date picker (`src/components/DateField.tsx`) storing midnight UTC timestamps.
  - Client-side `<canvas>` square crop and resize (`src/lib/upload.ts`, max 512×512 JPEG) before uploading avatars to Convex storage.
  - Keyboard arrow-key deck navigation (`←` / `→`) alongside pointer/touch drag-to-swipe (`src/components/room/SwipeDeck.tsx`).
  - Click/hover delete buttons on your own chat messages in `ChatSheet` and Game Over recap.
  - Web Share API with automatic clipboard fallback (`src/lib/pwa.ts`).

## Desktop and mobile layouts

R uses the same routes, session, and deployment in a browser and an installed window. The layout follows the window width, so resizing keeps form selections and chat drafts intact.

- Below 64rem (normally 1024px), the main tabs use bottom navigation. Home has horizontal rails for friends and recent games. Chat opens as a bottom sheet.
- At 64rem and wider, signed-in pages outside rooms have a floating left sidebar with History and New game shortcuts. It stays in view while scrolling and uses a compact layout below 80rem. Short windows can scroll the sidebar independently. Home places online friends beside game controls and recent games. Invite on a free friend starts setup with that friend selected. Auth screens show an interactive deck of sample questions from the shared categories.
- The desktop category picker shows four cards per row. Custom mix controls sit alongside the grid. Game settings, friend lists, alerts, account settings and history use the extra width for related content.
- Rooms keep their dark theme and their own controls. The desktop lobby shows cameras beside the invitation controls. Live games use separate video and deck columns. Chat opens as a drawer until 80rem (normally 1280px), when it docks as a third column. Host arrow keys still work with docked chat open unless focus is in an input or a modal is open.
- `e2e/desktop.spec.ts` covers navigation, invite selection, and resizing with chat open using the mock backend.

## PWA & iOS Safari setup

- **Manifest, icons & Richer Install UI:**
  - `public/manifest.webmanifest` declares `lang: "en"`, `dir: "ltr"`, `prefer_related_applications: false`, `launch_handler: { client_mode: ["focus-existing", "auto"] }` (reusing an open window on launch), app `shortcuts`, and Richer Install UI `screenshots` (`/screenshots/mobile-welcome.png` narrow and `/screenshots/desktop-room.png` wide).
  - Standard & maskable PNG icons (`public/icons/icon-{192,512}.png`, `icon-maskable-{192,512}.png`, `apple-touch-icon.png`, `badge-96.png`) and **22 light/dark `apple-touch-startup-image` splash PNGs** in `public/splash/` covering 11 iPhone and iPad viewport sizes (including `1284x2778`, `1125x2436`, `828x1792`, and `1668x2388`).
- **Viewport, theme & native-feeling ergonomics:**
  - `src/app/layout.tsx` sets `viewport-fit=cover` without `maximumScale: 1`, allowing pinch-to-zoom for WCAG 1.4.4 compliance.
  - `src/theme/ThemeProvider.tsx` (`ThemeProvider` and `RoomTheme`) updates all `<meta name="theme-color">` tags in place and syncs `color-scheme` on `<html>` across Light (`#FBEDEC`), Dark (`#1E0D16`), and always-dark `/room/[id]` transitions without conflicting media queries or React head mutations.
  - Native-like touch/focus ergonomics: `.pwa-no-callout` / `select-none` on `Navigation` and `SwipeDeck`, `:focus-visible` outlines in `globals.css`, and explicit `name` + `inputMode` attributes on `/sign-in` and `/sign-up` inputs for password managers and mobile keyboards.
- **Service Worker (`public/sw.js`) & update lifecycle (`src/lib/pwa.ts`):**
  - Served with `Cache-Control: no-cache, no-store, must-revalidate` via `next.config.ts` so iOS Safari and desktop browsers always check for updates.
  - **Dev-mode opt-out:** `registerServiceWorker` skips registering `/sw.js` in `NODE_ENV === "development"` (unless `NEXT_PUBLIC_ENABLE_DEV_SW=1` is set) so local hot-reload stays clean, while registering normally in production builds (`next start` / Vercel / Playwright E2E).
  - **Versioned, bounded caches:**
    - `r-precache-v2`: resiliently precaches `/offline.html`, `/manifest.webmanifest`, `/favicon.png`, standard + maskable icons, `apple-touch-icon.png`, and `badge-96.png`.
    - `r-static-v2`: cache-first for `/_next/static/*` (bounded to 120 entries).
    - `r-assets-v2`: stale-while-revalidate for static assets (bounded to 60 entries).
  - **Navigation & bypass rules:** network-first for navigations with an 8-second timeout and `/offline.html` fallback; always bypasses `/api/`, Convex, Agora, and Next.js RSC requests (`RSC: 1` / `_rsc`).
  - **Controlled updates:** `swStore.getServerSnapshot` returns a cached constant for hydration-safe `useSyncExternalStore`, and `checkForSwUpdate()` awaits any `reg.installing` worker state transition instead of racing. Updates wait for user confirmation via `UpdateBanner` (suppressed inside `/room/*`), sending `{ type: "SKIP_WAITING" }` before reloading.
- **Web Push & App Badging:**
  - Handles `push` (including best-effort `setAppBadge()`), `notificationclick` (routing directly to `/alerts`, `/friend/[id]`, or `/room/[id]`), and `pushsubscriptionchange` (notifying open clients via `PUSH_SUBSCRIPTION_CHANGED`, synced back to Convex in `SignedInServices.tsx`).
  - `setAppBadge` / `clearAppBadge` in `src/lib/pwa.ts` sync the OS app icon badge with unread `alertCount` in `Navigation.tsx`.
  - Signing out on `/you` unsubscribes Web Push (`unsubscribeFromWebPush` + `unregisterWebPush`) and clears the app badge before calling `authClient.signOut()`.
- **Install UX:**
  - Android / desktop Chrome & Edge: captures `beforeinstallprompt` and offers an Install button on Home and You.
  - iOS Safari: detects non-standalone iOS browsers and shows a guided "Add to Home Screen" sheet (required on iOS 16.4+ for fullscreen standalone mode and Web Push).
  - In Settings → Notifications, choose **Enable push notifications** and grant browser permission (always triggered by an explicit user tap). **Send test notification** sends a real Web Push to this browser only. A successful send means the push service accepted it. Tapping the notification opens Settings.
  - Notifications use R’s app icon and monochrome badge. Replacing a grouped notification requests another alert (`renotify: true`). The browser and operating system control sound, including silent mode and Do Not Disturb.
- **Security & static asset headers (`next.config.ts`):**
  - Pages send `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy` (including `frame-ancestors 'none'`), and `Permissions-Policy` allowing `camera=(self)` and `microphone=(self)`.
  - Static PWA imagery under `/icons/*`, `/splash/*`, and `/screenshots/*` is served with long-lived `Cache-Control` headers.

## Running & deploying on Vercel

1. Copy `apps/web/.env.example` to `apps/web/.env.local` and set `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CONVEX_SITE_URL`, and `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
2. In `packages/backend`, set `SITE_URL` (your production web URL, e.g. `https://r.example.com`) and the VAPID env vars (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
3. On Vercel, set the project Root Directory to `apps/web` (or deploy from the monorepo with pnpm workspace detection). Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` to the Convex public key before deploying. Next.js embeds it at build time. Keep the private key only in Convex. Vercel provides HTTPS and App Router routing automatically—no custom SPA rewrites are needed.
4. For testing camera/mic or Service Workers on a physical phone over LAN during local dev, run `pnpm --filter @r/web dev -- --experimental-https` or expose port 3000 via an HTTPS tunnel.
