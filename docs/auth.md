# Sign-in and profiles

- Better Auth runs inside Convex through `@convex-dev/better-auth` (`convex/auth.ts`, routes registered with CORS in `convex/http.ts`).
- Methods: email and password, Google, and Apple (Apple is shown on iOS mobile, and optionally on web when `NEXT_PUBLIC_APPLE_WEB_SIGNIN=1`).
- Mobile client: `apps/mobile/src/lib/auth-client.ts` (Expo plugin with SecureStore, plus the Convex plugin).
- Web PWA client: `apps/web/src/lib/auth-client.ts` (same-origin `/api/auth/[...all]` proxied via `convexBetterAuthNextJs`, keeping session cookies first-party for iOS Safari standalone PWAs). `SITE_URL` / `TRUSTED_ORIGINS` are added to Better Auth's `trustedOrigins`.
- After sign-up, the person must create a profile (`profiles.create`): display name, unique username (3 to 20 lowercase letters, numbers, dots or underscores), birth date (picked on a day/month/year wheel, stored as midnight UTC) and an optional photo stored in Convex file storage.
- Server functions find the caller's profile with `requireProfile` in `convex/lib.ts`.
