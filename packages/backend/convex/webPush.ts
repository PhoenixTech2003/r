"use node";

import { v } from "convex/values";
import * as webpush from "web-push";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

export const sendToSubscriptions = internalAction({
  args: {
    subscriptions: v.array(
      v.object({
        id: v.id("webPushSubscriptions"),
        endpoint: v.string(),
        p256dh: v.string(),
        auth: v.string(),
      }),
    ),
    title: v.string(),
    body: v.string(),
    data: v.any(),
  },
  handler: async (ctx, { subscriptions, title, body, data }) => {
    if (subscriptions.length === 0) return;

    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT || "mailto:support@r.app";

    if (!publicKey || !privateKey) {
      console.warn("Web Push skipped: VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be set");
      return;
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);
    const payload = JSON.stringify({ title, body, data });

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload,
          );
        } catch (err) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? (err as { statusCode?: unknown }).statusCode
              : undefined;
          if (statusCode === 404 || statusCode === 410) {
            await ctx.runMutation(internal.notify.deleteWebPushSubscription, { id: sub.id });
          } else {
            console.error("Web push failed", statusCode ?? err);
          }
        }
      }),
    );
  },
});
