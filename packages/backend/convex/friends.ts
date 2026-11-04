import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import {
  fail,
  getFriendship,
  isBlockedEitherWay,
  pairKey,
  publicProfile,
  requireProfile,
} from "./lib";
import { APP_ROOM, presence } from "./presence";

async function friendIdsOf(ctx: QueryCtx, userId: Id<"profiles">, status: Doc<"friendships">["status"]) {
  const asA = await ctx.db
    .query("friendships")
    .withIndex("by_userA", (q) => q.eq("userA", userId).eq("status", status))
    .collect();
  const asB = await ctx.db
    .query("friendships")
    .withIndex("by_userB", (q) => q.eq("userB", userId).eq("status", status))
    .collect();
  return [...asA, ...asB];
}

/** Your friends, with whether each is online and whether they're in a game right now. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const rows = await friendIdsOf(ctx, me._id, "accepted");
    const online = await presence.listRoom(ctx, APP_ROOM, true);
    const onlineIds = new Set(online.map((o) => o.userId));
    const friends = [];
    for (const row of rows) {
      const id = row.userA === me._id ? row.userB : row.userA;
      const p = await ctx.db.get(id);
      if (!p) continue;
      const inGame = (await presence.listUser(ctx, id, true)).some((r) => r.roomId !== APP_ROOM);
      friends.push({
        ...(await publicProfile(ctx, p)),
        since: row.createdAt,
        online: onlineIds.has(id),
        inGame,
      });
    }
    return friends.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  },
});

/** Requests other people have sent you. */
export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const rows = await friendIdsOf(ctx, me._id, "pending");
    const out = [];
    for (const row of rows) {
      if (row.requestedBy === me._id) continue;
      const p = await ctx.db.get(row.requestedBy);
      if (p) out.push({ friendshipId: row._id, ...(await publicProfile(ctx, p)) });
    }
    return out;
  },
});

/** Ids of people you've sent a request to, so search results can show "Requested". */
export const outgoingIds = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const rows = await friendIdsOf(ctx, me._id, "pending");
    return rows
      .filter((r) => r.requestedBy === me._id)
      .map((r) => (r.userA === me._id ? r.userB : r.userA));
  },
});

export const send = mutation({
  args: { userId: v.id("profiles") },
  handler: async (ctx, { userId }) => {
    const me = await requireProfile(ctx);
    if (userId === me._id) fail("You can't add yourself.");
    if (await isBlockedEitherWay(ctx, me._id, userId)) fail("You can't add this person.");
    const existing = await getFriendship(ctx, me._id, userId);
    if (existing?.status === "accepted") return;
    if (existing) {
      // They already asked you: accept instead of sending a second request.
      if (existing.requestedBy !== me._id) {
        await ctx.db.patch(existing._id, { status: "accepted" });
        await ctx.scheduler.runAfter(0, internal.notify.send, {
          userIds: [userId],
          title: `${me.name} accepted your friend request`,
          body: "Invite them to a game.",
          data: { type: "friendAccepted", userId: me._id },
        });
      }
      return;
    }
    await ctx.db.insert("friendships", {
      ...pairKey(me._id, userId),
      status: "pending",
      requestedBy: me._id,
      createdAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.notify.send, {
      userIds: [userId],
      title: "New friend request",
      body: `${me.name} (@${me.username}) wants to be friends.`,
      data: { type: "friendRequest" },
    });
  },
});

export const respond = mutation({
  args: { friendshipId: v.id("friendships"), accept: v.boolean() },
  handler: async (ctx, { friendshipId, accept }) => {
    const me = await requireProfile(ctx);
    const row = await ctx.db.get(friendshipId);
    if (!row || row.status !== "pending") fail("This request is no longer open.");
    if (row.requestedBy === me._id || (row.userA !== me._id && row.userB !== me._id)) {
      fail("This request isn't yours to answer.");
    }
    if (!accept) {
      await ctx.db.delete(row._id);
      return;
    }
    await ctx.db.patch(row._id, { status: "accepted", createdAt: Date.now() });
    await ctx.scheduler.runAfter(0, internal.notify.send, {
      userIds: [row.requestedBy],
      title: `${me.name} accepted your friend request`,
      body: "Invite them to a game.",
      data: { type: "friendAccepted", userId: me._id },
    });
  },
});

/** Cancel a request you sent, or remove an existing friend. */
export const remove = mutation({
  args: { userId: v.id("profiles") },
  handler: async (ctx, { userId }) => {
    const me = await requireProfile(ctx);
    const row = await getFriendship(ctx, me._id, userId);
    if (row) await ctx.db.delete(row._id);
  },
});

export const profile = query({
  args: { userId: v.id("profiles") },
  handler: async (ctx, { userId }) => {
    const me = await requireProfile(ctx);
    const p = await ctx.db.get(userId);
    if (!p || (await isBlockedEitherWay(ctx, me._id, userId))) return null;
    const friendship = await getFriendship(ctx, me._id, userId);
    const myRooms = await ctx.db
      .query("roomMembers")
      .withIndex("by_user", (q) => q.eq("userId", me._id))
      .collect();
    let gamesTogether = 0;
    for (const m of myRooms) {
      const theirs = await ctx.db
        .query("roomMembers")
        .withIndex("by_room_user", (q) => q.eq("roomId", m.roomId).eq("userId", userId))
        .unique();
      if (theirs) gamesTogether++;
    }
    return {
      ...(await publicProfile(ctx, p)),
      status: friendship?.status ?? null,
      requestedByMe: friendship?.requestedBy === me._id,
      since: friendship?.status === "accepted" ? friendship.createdAt : null,
      gamesTogether,
    };
  },
});

export const block = mutation({
  args: {
    userId: v.id("profiles"),
    report: v.optional(v.object({ reason: v.string(), messageId: v.optional(v.id("messages")) })),
  },
  handler: async (ctx, { userId, report }) => {
    const me = await requireProfile(ctx);
    if (userId === me._id) fail("You can't block yourself.");
    const existing = await ctx.db
      .query("blocks")
      .withIndex("by_pair", (q) => q.eq("blockerId", me._id).eq("blockedId", userId))
      .unique();
    if (!existing) {
      await ctx.db.insert("blocks", { blockerId: me._id, blockedId: userId, createdAt: Date.now() });
    }
    const friendship = await getFriendship(ctx, me._id, userId);
    if (friendship) await ctx.db.delete(friendship._id);
    // Drop pending invites between the two of you.
    for (const [from, to] of [
      [me._id, userId],
      [userId, me._id],
    ] as const) {
      const pending = await ctx.db
        .query("invites")
        .withIndex("by_to_status", (q) => q.eq("toId", to).eq("status", "pending"))
        .collect();
      for (const inv of pending) {
        if (inv.fromId === from) await ctx.db.patch(inv._id, { status: "expired" });
      }
    }
    if (report) {
      await ctx.db.insert("reports", {
        reporterId: me._id,
        reportedId: userId,
        messageId: report.messageId,
        reason: report.reason.trim() || "No reason given",
        status: "open",
        createdAt: Date.now(),
      });
    }
  },
});

export const report = mutation({
  args: { userId: v.id("profiles"), reason: v.string(), messageId: v.optional(v.id("messages")) },
  handler: async (ctx, { userId, reason, messageId }) => {
    const me = await requireProfile(ctx);
    await ctx.db.insert("reports", {
      reporterId: me._id,
      reportedId: userId,
      messageId,
      reason: reason.trim() || "No reason given",
      status: "open",
      createdAt: Date.now(),
    });
  },
});

export const unblock = mutation({
  args: { userId: v.id("profiles") },
  handler: async (ctx, { userId }) => {
    const me = await requireProfile(ctx);
    const row = await ctx.db
      .query("blocks")
      .withIndex("by_pair", (q) => q.eq("blockerId", me._id).eq("blockedId", userId))
      .unique();
    if (row) await ctx.db.delete(row._id);
  },
});

export const blocked = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const rows = await ctx.db
      .query("blocks")
      .withIndex("by_blocker", (q) => q.eq("blockerId", me._id))
      .collect();
    const out = [];
    for (const r of rows) {
      const p = await ctx.db.get(r.blockedId);
      if (p) out.push(await publicProfile(ctx, p));
    }
    return out;
  },
});
