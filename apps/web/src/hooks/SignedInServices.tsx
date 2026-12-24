"use client";

import usePresence from "@convex-dev/presence/react";
import { useMutation } from "convex/react";
import { useEffect } from "react";
import { api, type Id } from "@/lib/api";
import { getPushSupportState, subscribeToWebPush } from "@/lib/pwa";

const APP_ROOM = "app";

/**
 * Browser presence heartbeat and silent Web Push subscription sync
 * (only re-syncs if the user has already granted Notification permission).
 */
export function SignedInServices({ profileId }: { profileId: Id<"profiles"> }) {
  usePresence(api.presence, APP_ROOM, profileId);
  const registerWebPush = useMutation(api.notify.registerWebPushSubscription);

  useEffect(() => {
    let active = true;
    getPushSupportState()
      .then(async ({ state }) => {
        if (!active || state !== "subscribed") return;
        const sub = await subscribeToWebPush();
        if (active) await registerWebPush(sub);
      })
      .catch(() => {
        // Silent background sync; user can explicitly re-enable in Settings.
      });
    return () => {
      active = false;
    };
  }, [registerWebPush]);

  return null;
}
