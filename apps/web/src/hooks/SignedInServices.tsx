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

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        subscription?: { endpoint?: string; p256dh?: string; auth?: string };
      } | null;

      if (data?.type !== "PUSH_SUBSCRIPTION_CHANGED") return;
      const sub = data.subscription;
      if (
        !sub ||
        typeof sub.endpoint !== "string" ||
        typeof sub.p256dh !== "string" ||
        typeof sub.auth !== "string" ||
        !sub.endpoint ||
        !sub.p256dh ||
        !sub.auth
      ) {
        return;
      }

      void registerWebPush({
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
        userAgent: navigator.userAgent.slice(0, 200),
      }).catch(() => {
        // Silent background sync; user can explicitly re-enable in Settings.
      });
    };

    navigator.serviceWorker.addEventListener("message", handleMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleMessage);
    };
  }, [registerWebPush]);

  return null;
}
