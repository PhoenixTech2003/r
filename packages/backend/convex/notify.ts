import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery, mutation } from "./_generated/server";
import { fail, isPushEndpoint, requireProfile } from "./lib";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export const registerPushToken = mutation({
  args: { token: v.string(), platform: v.union(v.literal("ios"), v.literal("android")) },
  handler: async (ctx, { token, platform }) => {
    const me = await requireProfile(ctx);
    const existing = await ctx.db
      .query("pushTokens")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { userId: me._id, platform, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("pushTokens", { userId: me._id, token, platform, updatedAt: Date.now() });
    }
  },
});

export const unregisterPushToken = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const existing = await ctx.db
      .query("pushTokens")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
  },
});

export const tokensFor = internalQuery({
  args: { userIds: v.array(v.id("profiles")) },
  handler: async (ctx, { userIds }) => {
    const tokens: string[] = [];
    for (const userId of userIds) {
      const rows = await ctx.db
        .query("pushTokens")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      tokens.push(...rows.map((r) => r.token));
    }
    return tokens;
  },
});

export const registerWebPushSubscription = mutation({
  args: {
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, { endpoint, p256dh, auth, userAgent }) => {
    const me = await requireProfile(ctx);
    if (!isPushEndpoint(endpoint)) fail("This browser’s push service isn’t supported.");
    const existing = await ctx.db
      .query("webPushSubscriptions")
      .withIndex("by_endpoint", (q) => q.eq("endpoint", endpoint))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        userId: me._id,
        p256dh,
        auth,
        userAgent,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("webPushSubscriptions", {
        userId: me._id,
        endpoint,
        p256dh,
        auth,
        userAgent,
        updatedAt: Date.now(),
      });
    }
  },
});

export const myWebPushSubscription = internalQuery({
  args: { endpoint: v.string() },
  handler: async (ctx, { endpoint }) => {
    const me = await requireProfile(ctx);
    const sub = await ctx.db
      .query("webPushSubscriptions")
      .withIndex("by_endpoint", (q) => q.eq("endpoint", endpoint))
      .unique();
    if (!sub || sub.userId !== me._id) return null;
    return { id: sub._id, endpoint, p256dh: sub.p256dh, auth: sub.auth };
  },
});

export const unregisterWebPushSubscription = mutation({
  args: { endpoint: v.string() },
  handler: async (ctx, { endpoint }) => {
    const me = await requireProfile(ctx);
    const existing = await ctx.db
      .query("webPushSubscriptions")
      .withIndex("by_endpoint", (q) => q.eq("endpoint", endpoint))
      .unique();
    if (existing && existing.userId === me._id) {
      await ctx.db.delete(existing._id);
    }
  },
});

export const deleteWebPushSubscription = internalMutation({
  args: { id: v.id("webPushSubscriptions") },
  handler: async (ctx, { id }) => {
    const existing = await ctx.db.get(id);
    if (existing) await ctx.db.delete(id);
  },
});

export const webPushSubscriptionsFor = internalQuery({
  args: { userIds: v.array(v.id("profiles")) },
  handler: async (ctx, { userIds }) => {
    const subscriptions: Array<{
      id: Id<"webPushSubscriptions">;
      endpoint: string;
      p256dh: string;
      auth: string;
    }> = [];
    for (const userId of new Set(userIds)) {
      const rows = await ctx.db
        .query("webPushSubscriptions")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      for (const r of rows) {
        subscriptions.push({ id: r._id, endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth });
      }
    }
    return subscriptions;
  },
});

/** Data the app reads when a notification is tapped, to open the right screen. */
const pushData = v.union(
  v.object({ type: v.literal("friendRequest") }),
  v.object({ type: v.literal("friendAccepted"), userId: v.id("profiles") }),
  v.object({ type: v.literal("roomInvite"), roomId: v.id("rooms") }),
  v.object({ type: v.literal("roomOpened"), roomId: v.id("rooms") }),
  v.object({ type: v.literal("mention"), roomId: v.id("rooms") }),
  v.object({ type: v.literal("nowHost"), roomId: v.id("rooms") }),
  v.object({ type: v.literal("friendOnline"), userId: v.id("profiles") }),
);

export const send = internalAction({
  args: {
    userIds: v.array(v.id("profiles")),
    title: v.string(),
    body: v.string(),
    data: pushData,
  },
  handler: async (ctx, { userIds, title, body, data }) => {
    if (userIds.length === 0) return;
    const [tokens, subscriptions] = await Promise.all([
      ctx.runQuery(internal.notify.tokensFor, { userIds }),
      ctx.runQuery(internal.notify.webPushSubscriptionsFor, { userIds }),
    ]);

    const channels: Promise<unknown>[] = [];

    if (tokens.length > 0) {
      channels.push(
        (async () => {
          const res = await fetch(EXPO_PUSH_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(tokens.map((to) => ({ to, title, body, data, sound: "default" }))),
          });
          if (!res.ok) console.error("Expo push failed", res.status, await res.text());
        })(),
      );
    }

    if (subscriptions.length > 0) {
      channels.push(
        ctx.runAction(internal.webPush.sendToSubscriptions, {
          subscriptions,
          title,
          body,
          data,
        }),
      );
    }

    const results = await Promise.allSettled(channels);
    for (const result of results) {
      if (result.status === "rejected") {
        console.error("Push delivery channel failed", result.reason);
      }
    }
  },
});

export const onlineFriendRecipients = internalQuery({
  args: { userId: v.id("profiles") },
  handler: async (ctx, { userId }) => {
    const asA = await ctx.db
      .query("friendships")
      .withIndex("by_userA", (q) => q.eq("userA", userId).eq("status", "accepted"))
      .collect();
    const asB = await ctx.db
      .query("friendships")
      .withIndex("by_userB", (q) => q.eq("userB", userId).eq("status", "accepted"))
      .collect();
    const friendIds: Id<"profiles">[] = [...asA.map((f) => f.userB), ...asB.map((f) => f.userA)];
    const recipients: Id<"profiles">[] = [];
    for (const id of friendIds) {
      const p = await ctx.db.get(id);
      if (p?.notifyFriendOnline) recipients.push(id);
    }
    const me = await ctx.db.get(userId);
    return { recipients, name: me?.name ?? "A friend" };
  },
});

export const friendCameOnline = internalAction({
  args: { userId: v.id("profiles") },
  handler: async (ctx, { userId }) => {
    const { recipients, name } = await ctx.runQuery(internal.notify.onlineFriendRecipients, { userId });
    await ctx.runAction(internal.notify.send, {
      userIds: recipients,
      title: `${name} is online`,
      body: "Start a game together?",
      data: { type: "friendOnline", userId },
    });
  },
});
