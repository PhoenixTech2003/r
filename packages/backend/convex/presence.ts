import { Presence } from "@convex-dev/presence";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { fail, getMembership, requireProfile } from "./lib";

export const presence = new Presence(components.presence);

/** Everyone signed in heartbeats this room, so friends can see who's online. */
export const APP_ROOM = "app";

/** Only send "came online" pushes for a person once per half hour. */
const ONLINE_NOTIFY_GAP_MS = 30 * 60 * 1000;

export const heartbeat = mutation({
  args: {
    roomId: v.string(),
    userId: v.string(),
    sessionId: v.string(),
    interval: v.number(),
  },
  handler: async (ctx, { roomId, userId, sessionId, interval }) => {
    const me = await requireProfile(ctx);
    if (userId !== me._id) fail("You can only send your own presence.");
    if (roomId !== APP_ROOM) {
      const membership = await getMembership(ctx, roomId as Id<"rooms">, me._id);
      if (!membership) fail("You're not in this game.");
      if (membership.leftAt !== undefined) {
        // A heartbeat that was in flight when they left: answer it, but don't count them as here.
        const tokens = await presence.heartbeat(ctx, roomId, userId, sessionId, interval);
        await presence.disconnect(ctx, tokens.sessionToken);
        return tokens;
      }
    } else {
      const rooms = await presence.listUser(ctx, me._id, true);
      const wasOnline = rooms.some((r) => r.roomId === APP_ROOM);
      const last = me.lastOnlineNotifiedAt ?? 0;
      if (!wasOnline && Date.now() - last > ONLINE_NOTIFY_GAP_MS) {
        await ctx.db.patch(me._id, { lastOnlineNotifiedAt: Date.now() });
        await ctx.scheduler.runAfter(0, internal.notify.friendCameOnline, { userId: me._id });
      }
    }
    return await presence.heartbeat(ctx, roomId, userId, sessionId, interval);
  },
});

export const list = query({
  args: { roomToken: v.string() },
  handler: async (ctx, { roomToken }) => {
    return await presence.list(ctx, roomToken);
  },
});

export const disconnect = mutation({
  args: { sessionToken: v.string() },
  handler: async (ctx, { sessionToken }) => {
    return await presence.disconnect(ctx, sessionToken);
  },
});
