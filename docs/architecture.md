# Architecture

- **Mobile app:** Expo Router, routes in `apps/mobile/src/app`. Three route groups are guarded in `src/app/_layout.tsx` with `Stack.Protected`:
  - signed out: the `(auth)` group (`welcome`, `sign-up`, `sign-in`). Its layout sets `initialRouteName: "welcome"`.
  - signed in without a profile: `profile-setup`
  - signed in with a profile: the `(tabs)` group (`home`, `friends`, `alerts`, `you`) and every other screen
- **Web PWA:** Next.js App Router in `apps/web/src/app` with full route parity, same-origin Better Auth proxy (`/api/auth/[...all]`), Agora Web SDK video rooms, Web Push, and iOS Safari PWA hardening. See `docs/web-pwa.md`.
- `src/app/index.tsx` (`/`) isn't guarded. It redirects to `/welcome`, `/profile-setup` or `/home`, so launching the app, signing out and links to `/` always land somewhere real.
- Loading states use the pulsing placeholders in `components/Skeleton.tsx` (`Skeleton`, `SkeletonRows`, `SkeletonMessages`). They hold still when the phone asks for reduced motion.
- The root layout keeps the last settled screens mounted while auth or the profile reloads, and gives the window and navigator the theme's background (`expo-system-ui`, navigation theme), so nothing flashes white between screens.
- Confirmations and errors use the app's own dialogs: `showDialog(title, message, actions)` and `showError(title, error)` from `components/Dialog.tsx`, never `Alert.alert`. One `DialogHost` at the root shows them, dark inside game rooms.
- Call tiles (`components/room/VideoTiles.tsx`) size themselves to the space they're given, like a video call grid, and stay between square and 3:5 portrait so faces aren't cropped. Muted people never show the talking ring.
- Sheets (`components/Sheet.tsx`, `ChatSheet`) and the auth and profile forms use `KeyboardAvoidingView` with `behavior="padding"` on both platforms, since Android is edge-to-edge.
- **Backend:** Convex in `packages/backend/convex`. Three components are installed in `convex.config.ts`: Better Auth, Agent and Presence.
- **Shared:** `packages/shared` holds the eight categories (names, colors, depth, sample questions), product limits (4 people, 10 questions by default, 20 at most), both color themes, and the vector scenes/icon paths shared by `apps/mobile` and `apps/web`.
- **Jigsaw puzzles** are a second game type in the same rooms, for one person or a group. See [puzzles.md](puzzles.md).
- The app imports the backend's generated `api` from `@r/backend/convex/_generated/api` (re-exported in `src/lib/api.ts`).

## Data model

See `packages/backend/convex/schema.ts`. Profiles are separate from Better Auth's own user table and are linked by `authId` (the Better Auth user id from the JWT subject).

## Differences from the spec

- Fallback questions live in code (`convex/fallback.ts`) instead of a `fallbackQuestions` table. It's easier to edit and review.
- "Share invite link" shares your username instead of a link that auto-adds you as friends. Auto-friending needs invite codes, which aren't built yet.
- Reports are stored in the `reports` table. There's no screen to review them yet (an open question in the spec).
