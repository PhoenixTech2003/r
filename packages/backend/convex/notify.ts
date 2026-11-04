import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalQuery, mutation } from "./_generated/server";
import { requireProfile } from "./lib";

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
    const tokens = await ctx.runQuery(internal.notify.tokensFor, { userIds });
    if (tokens.length === 0) return;
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(tokens.map((to) => ({ to, title, body, data, sound: "default" }))),
    });
    if (!res.ok) console.error("Expo push failed", res.status, await res.text());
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
