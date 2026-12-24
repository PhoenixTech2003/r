"use client";

import { convexClient } from "@convex-dev/better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Same-origin auth client proxied via `/api/auth/[...all]`.
 * Keeps session cookies first-party so iOS Safari PWAs never lose sessions to ITP.
 */
export const authClient = createAuthClient({
  plugins: [convexClient()],
});
