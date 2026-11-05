# Sign-in and profiles

- Better Auth runs inside Convex through `@convex-dev/better-auth` (`convex/auth.ts`, routes registered in `convex/http.ts`).
- Methods: email and password, Google, and Apple (Apple is only shown on iOS).
- The app's client is `src/lib/auth-client.ts` (Expo plugin with SecureStore, plus the Convex plugin). `ConvexBetterAuthProvider` in the root layout passes the session to Convex.
- After sign-up, the person must create a profile (`profiles.create`): display name, unique username (3 to 20 lowercase letters, numbers, dots or underscores), birth date (picked on a day/month/year wheel, stored as midnight UTC) and an optional photo stored in Convex file storage.
- Server functions find the caller's profile with `requireProfile` in `convex/lib.ts`.
