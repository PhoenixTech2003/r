import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { activeMembers, fail, getMembership, publicProfile, requireActiveMember, requireHost, requireProfile } from "./lib";
import { presence } from "./presence";

const MAX_LENGTH = 1000;

export const list = query({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const me = await requireProfile(ctx);
    if (!(await getMembership(ctx, roomId, me._id))) return [];
    const rows = await ctx.db
      .query("messages")
      .withIndex("by_room", (q) => q.eq("roomId", roomId))
      .order("desc")
      .take(200);
    const authors = new Map<Id<"profiles">, Awaited<ReturnType<typeof publicProfile>> | null>();
    const out = [];
    for (const m of rows.reverse()) {
      if (!authors.has(m.authorId)) {
        const p = await ctx.db.get(m.authorId);
        authors.set(m.authorId, p ? await publicProfile(ctx, p) : null);
      }
      out.push({
        _id: m._id,
        body: m.body,
        mentions: m.mentions,
        createdAt: m.createdAt,
        author: authors.get(m.authorId) ?? null,
        mine: m.authorId === me._id,
      });
    }
    return out;
  },
});

export const send = mutation({
  args: { roomId: v.id("rooms"), body: v.string(), mentions: v.array(v.id("profiles")) },
  handler: async (ctx, { roomId, body, mentions }) => {
    const { me, room } = await requireActiveMember(ctx, roomId);
    if (room.status === "ended") fail("This game has ended.");
    const text = body.trim();
    if (!text) return;
    if (text.length > MAX_LENGTH) fail(`Messages can be up to ${MAX_LENGTH} characters.`);
    const inRoom = new Set((await activeMembers(ctx, roomId)).map((m) => m.userId));
    const tagged = [...new Set(mentions)].filter((id) => id !== me._id && inRoom.has(id));
    await ctx.db.insert("messages", { roomId, authorId: me._id, body: text, mentions: tagged, createdAt: Date.now() });

    // Push only to tagged people who aren't looking at the room right now.
    if (tagged.length > 0) {
      const online = new Set(
        (await presence.listRoom(ctx, roomId, true)).map((s) => s.userId),
      );
      const away = tagged.filter((id) => !online.has(id));
      if (away.length > 0) {
        await ctx.scheduler.runAfter(0, internal.notify.send, {
          userIds: away,
          title: `${me.name} mentioned you`,
          body: text.slice(0, 140),
          data: { type: "mention", roomId },
        });
      }
    }
  },
});

export const remove = mutation({
  args: { messageId: v.id("messages") },
  handler: async (ctx, { messageId }) => {
    const me = await requireProfile(ctx);
    const msg = await ctx.db.get(messageId);
    if (!msg) return;
    if (msg.authorId !== me._id) fail("You can only delete your own messages.");
    await ctx.db.delete(messageId);
  },
});

export const clear = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    await requireHost(ctx, roomId);
    const rows = await ctx.db
      .query("messages")
      .withIndex("by_room", (q) => q.eq("roomId", roomId))
      .collect();
    for (const m of rows) await ctx.db.delete(m._id);
  },
});
