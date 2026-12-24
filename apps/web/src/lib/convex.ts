"use client";

import { ConvexReactClient } from "convex/react";

const rawUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
export const isConvexConfigured = Boolean(rawUrl && rawUrl.startsWith("http"));

// Use a safe fallback URL only so static prerender / offline shells don't crash on import.
const url = isConvexConfigured ? rawUrl! : "https://unconfigured.convex.cloud";

export const convex = new ConvexReactClient(url, {
  unsavedChangesWarning: false,
});
