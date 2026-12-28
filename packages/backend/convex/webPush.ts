"use node";

import { v, type Infer } from "convex/values";
import * as webpush from "web-push";
import { internal } from "./_generated/api";
import { action, internalAction, type ActionCtx } from "./_generated/server";
import { isPushEndpoint } from "./lib";

const subscription = v.object({
  id: v.id("webPushSubscriptions"),
  endpoint: v.string(),
  p256dh: v.string(),
  auth: v.string(),
});

type SendResult = "sent" | "expired" | "failed";

async function sendPush(
  ctx: ActionCtx,
  sub: Infer<typeof subscription>,
  payload: string,
  ttl?: number,
): Promise<SendResult> {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    console.warn("Web Push skipped because VAPID credentials are missing");
    return "failed";
  }
  if (!isPushEndpoint(sub.endpoint)) return "failed";

  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      payload,
      { vapidDetails: { subject, publicKey, privateKey }, timeout: 10000, TTL: ttl },
    );
    return "sent";
  } catch (err) {
    const status = typeof err === "object" && err !== null && "statusCode" in err ? err.statusCode : null;
    if (status === 404 || status === 410) {
      await ctx.runMutation(internal.notify.deleteWebPushSubscription, { id: sub.id });
      return "expired";
    }
    console.error("Web push failed", status);
    return "failed";
  }
}

export const sendTestNotification = action({
  args: { endpoint: v.string() },
  handler: async (ctx, { endpoint }): Promise<SendResult> => {
    const sub = await ctx.runQuery(internal.notify.myWebPushSubscription, { endpoint });
    if (!sub) return "expired";
    const payload = JSON.stringify({
      title: "R",
      body: "Test notification received. You’re all set!",
      data: { type: "test" },
    });
    return sendPush(ctx, sub, payload, 60);
  },
});

export const sendToSubscriptions = internalAction({
  args: {
    subscriptions: v.array(subscription),
    title: v.string(),
    body: v.string(),
    data: v.any(),
  },
  handler: async (ctx, { subscriptions, title, body, data }) => {
    const payload = JSON.stringify({ title, body, data });
    await Promise.all(subscriptions.map((sub) => sendPush(ctx, sub, payload)));
  },
});
