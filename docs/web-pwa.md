# Web and PWA (`apps/web`)

The web app lives in `apps/web` as a standalone **Next.js (App Router)** Progressive Web App designed to deploy on **Vercel**, sharing `packages/backend` (Convex) and `packages/shared` (categories, product limits, theme colors, SVG scenes, and icon paths). It is the primary way iOS users access R, and also supports Android Chrome and desktop browsers.

## Architecture highlights

- **Same-origin auth proxy:** `src/app/api/auth/[...all]/route.ts` uses `convexBetterAuthNextJs` from `@convex-dev/better-auth/nextjs` to proxy Better Auth requests through Next.js on the same origin as the PWA. Session cookies stay first-party, avoiding iOS Safari ITP cookie issues in standalone mode.
- **Presence:** Uses `@convex-dev/presence/react` (browser `visibilitychange` + `beforeunload` heartbeats) for both global `"app"` online status and per-room presence.
- **Video calls:** `src/hooks/useAgoraCall.ts` and `src/components/room/VideoTiles.tsx` use `agora-rtc-sdk-ng` (dynamically imported client-side) with the exact same Convex token action (`convex/agora.ts`).
  - Handles browser camera/microphone permission recovery, `AgoraRTC.onAutoplayFailed` audio unlock banner, multi-camera flip (`getCameras()` + `setDevice`), token renewal, and iOS Safari background/app-switch track recovery on `visibilitychange`.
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

- **Manifest & icons:** `public/manifest.webmanifest`, standard & maskable PNG icons (`public/icons/icon-{192,512}.png`, `icon-maskable-{192,512}.png`, `apple-touch-icon.png`, `badge-96.png`), and 14 light/dark `apple-touch-startup-image` splash PNGs in `public/splash/`.
- **Service Worker (`public/sw.js`):**
  - Served with `Cache-Control: no-cache, no-store, must-revalidate` via `next.config.ts` so iOS Safari and desktop browsers always check for updates.
  - Precaches `/offline.html` and core icons, uses network-first for navigations with offline fallback, stale-while-revalidate for static assets, and never intercepts `/api/`, Convex, or Agora traffic.
  - Controlled update flow: waits for user confirmation via `UpdateBanner` (suppressed while inside `/room/*`), sending `{ type: "SKIP_WAITING" }` before reloading.
  - Handles `push` and `notificationclick` events to route users directly to `/alerts`, `/friend/[id]`, or `/room/[id]`.
- **Install & Web Push UX:**
  - Android / desktop Chrome & Edge: captures `beforeinstallprompt` and offers an Install button on Home and You.
  - iOS Safari: detects non-standalone iOS browsers and shows a guided "Add to Home Screen" sheet (required on iOS 16.4+ for fullscreen standalone mode and Web Push).
  - In Settings → Notifications, choose **Enable push notifications** and grant browser permission. **Send test notification** sends a real Web Push to this browser only. A successful send means the push service accepted it. Tapping the notification opens Settings.
  - Notifications use R’s app icon and monochrome badge. Replacing a grouped notification requests another alert. The browser and operating system control sound, including silent mode and Do Not Disturb.

## Running & deploying on Vercel

1. Copy `apps/web/.env.example` to `apps/web/.env.local` and set `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CONVEX_SITE_URL`, and `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
2. In `packages/backend`, set `SITE_URL` (your production web URL, e.g. `https://r.example.com`) and the VAPID env vars (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
3. On Vercel, set the project Root Directory to `apps/web` (or deploy from the monorepo with pnpm workspace detection). Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` to the Convex public key before deploying. Next.js embeds it at build time. Keep the private key only in Convex. Vercel provides HTTPS and App Router routing automatically—no custom SPA rewrites are needed.
4. For testing camera/mic or Service Workers on a physical phone over LAN during local dev, run `pnpm --filter @r/web dev -- --experimental-https` or expose port 3000 via an HTTPS tunnel.
