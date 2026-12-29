import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import {
  CATEGORIES,
  MAX_ROOM_MEMBERS,
  agoraUid,
  clampQuestionCount,
  type CategoryId,
} from "@r/shared";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import {
  activeMembers,
  areFriends,
  fail,
  getMembership,
  isBlockedEitherWay,
  publicProfile,
  type PublicProfile,
  requireActiveMember,
  requireHost,
  requireProfile,
} from "./lib";
import { presence } from "./presence";
import { closePuzzle, puzzleSummary, releaseHoldIn } from "./puzzleHelpers";
import { categoryId } from "./schema";

/** A host who has been gone this long loses the deck to the next person who joined. */
const HOST_GONE_MS = 20_000;

function roomTitle(room: Doc<"rooms">, customName?: string) {
  if (room.game === "puzzle") return "Jigsaw puzzle";
  if (room.mode === "custom") return customName ?? "Custom mix";
  const first = room.categories[0];
  return first ? CATEGORIES[first].name : "Game";
}

async function titleFor(ctx: MutationCtx, room: Doc<"rooms">) {
  const custom = room.customGameId ? await ctx.db.get(room.customGameId) : null;
  return roomTitle(room, custom?.name);
}

async function seatsTaken(ctx: MutationCtx, roomId: Id<"rooms">) {
  const members = await activeMembers(ctx, roomId);
  const pending = await ctx.db
    .query("invites")
    .withIndex("by_room", (q) => q.eq("roomId", roomId).eq("status", "pending"))
    .collect();
  return { members, pending, taken: members.length + pending.length };
}

/** Something for the invite push, like "Fun, 10 questions." */
async function describe(ctx: MutationCtx, room: Doc<"rooms">) {
  const puzzle = await puzzleSummary(ctx, room);
  const size = puzzle ? `${puzzle.pieceCount} pieces` : `${room.questionLimit} questions`;
  return `${await titleFor(ctx, room)}, ${size}.`;
}

export async function sendInvites(
  ctx: MutationCtx,
  room: Doc<"rooms">,
  from: Doc<"profiles">,
  userIds: Id<"profiles">[],
) {
  const { members, pending, taken } = await seatsTaken(ctx, room._id);
  const already = new Set<string>([...members.map((m) => m.userId), ...pending.map((p) => p.toId)]);
  const fresh = [...new Set(userIds)].filter((id) => !already.has(id));
  if (taken + fresh.length > MAX_ROOM_MEMBERS) {
    fail(`Rooms hold up to ${MAX_ROOM_MEMBERS} people, including the host.`);
  }
  for (const toId of fresh) {
    if (!(await areFriends(ctx, from._id, toId))) fail("You can only invite friends.");
    if (await isBlockedEitherWay(ctx, from._id, toId)) fail("You can't invite this person.");
    await ctx.db.insert("invites", {
      roomId: room._id,
      fromId: from._id,
      toId,
      status: "pending",
      createdAt: Date.now(),
    });
  }
  if (fresh.length > 0) {
    await ctx.scheduler.runAfter(0, internal.notify.send, {
      userIds: fresh,
      title: `${from.name} invited you to play`,
      body: await describe(ctx, room),
      data: { type: "roomInvite", roomId: room._id },
    });
  }
}

export const create = mutation({
  args: {
    mode: v.union(v.literal("standard"), v.literal("custom")),
    categories: v.array(categoryId),
    customGameId: v.optional(v.id("customGames")),
    questionLimit: v.number(),
    adultMode: v.boolean(),
    inviteeIds: v.array(v.id("profiles")),
  },
  handler: async (ctx, args) => {
    const me = await requireProfile(ctx);
    let categories: CategoryId[] = [...new Set(args.categories)];
    if (args.customGameId) {
      const game = await ctx.db.get(args.customGameId);
      if (!game || game.ownerId !== me._id) fail("This custom game isn't yours.");
      categories = game.categories;
    }
    if (args.mode === "standard" && categories.length !== 1) fail("Pick one category.");
    if (args.mode === "custom" && categories.length < 2) fail("Pick at least two categories.");
    if (args.adultMode && !me.adultModeOptIn) fail("Turn on 18+ mode in your settings first.");

    const roomId = await ctx.db.insert("rooms", {
      hostId: me._id,
      mode: args.mode,
      categories,
      customGameId: args.customGameId,
      questionLimit: clampQuestionCount(args.questionLimit),
      adultMode: args.adultMode,
      status: "lobby",
      generation: "pending",
      currentIndex: 0,
      revealedCount: 0,
      createdAt: Date.now(),
    });
    await ctx.db.insert("roomMembers", { roomId, userId: me._id, joinedAt: Date.now() });
    const room = (await ctx.db.get(roomId))!;
    await sendInvites(ctx, room, me, args.inviteeIds);
    await ctx.scheduler.runAfter(0, internal.deck.generate, { roomId, fromIndex: 0 });
    return roomId;
  },
});

export const invite = mutation({
  args: { roomId: v.id("rooms"), userIds: v.array(v.id("profiles")) },
  handler: async (ctx, { roomId, userIds }) => {
    const { me, room } = await requireHost(ctx, roomId);
    if (room.status === "ended") fail("This game has ended.");
    if (room.solo) fail("Solo puzzles are just for you.");
    await sendInvites(ctx, room, me, userIds);
  },
});

/** Everything the room screen needs. Cards the host hasn't reached yet stay hidden. */
export const get = query({
  // A plain string, so a broken or old link shows "not available" instead of throwing.
  args: { roomId: v.string() },
  handler: async (ctx, args) => {
    const me = await requireProfile(ctx);
    const roomId = ctx.db.normalizeId("rooms", args.roomId);
    const room = roomId ? await ctx.db.get(roomId) : null;
    if (!roomId || !room) return null;
    const membership = await getMembership(ctx, roomId, me._id);
    const invite = await ctx.db
      .query("invites")
      .withIndex("by_to_status", (q) => q.eq("toId", me._id).eq("status", "pending"))
      .filter((q) => q.eq(q.field("roomId"), roomId))
      .first();
    if (!membership && !invite) return null;

    // After a game ends, show everyone who played, not just who was left at the end.
    const memberRows =
      room.status === "ended"
        ? await ctx.db.query("roomMembers").withIndex("by_room", (q) => q.eq("roomId", roomId)).collect()
        : await activeMembers(ctx, roomId);
    const members = [];
    for (const m of memberRows) {
      const p = await ctx.db.get(m.userId);
      if (!p) continue;
      members.push({
        ...(await publicProfile(ctx, p)),
        joinedAt: m.joinedAt,
        leftAt: m.leftAt ?? null,
        isHost: p._id === room.hostId,
        agoraUid: agoraUid(p._id),
      });
    }
    const pendingInvites = [];
    for (const inv of await ctx.db
      .query("invites")
      .withIndex("by_room", (q) => q.eq("roomId", roomId).eq("status", "pending"))
      .collect()) {
      const p = await ctx.db.get(inv.toId);
      if (p) pendingInvites.push(await publicProfile(ctx, p));
    }
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_room_index", (q) => q.eq("roomId", roomId).lt("index", room.revealedCount))
      .collect();
    // The host's phone holds the next card in hand so a swipe shows it at once.
    const upcoming =
      room.hostId === me._id && room.status === "live"
        ? await ctx.db
            .query("questions")
            .withIndex("by_room_index", (q) => q.eq("roomId", roomId).eq("index", room.revealedCount))
            .unique()
        : null;
    const custom = room.customGameId ? await ctx.db.get(room.customGameId) : null;
    const host = members.find((m) => m.isHost) ?? null;
    return {
      _id: room._id,
      title: roomTitle(room, custom?.name),
      game: room.game ?? ("deck" as const),
      solo: room.solo ?? false,
      puzzle: await puzzleSummary(ctx, room),
      mode: room.mode,
      categories: room.categories,
      questionLimit: room.questionLimit,
      adultMode: room.adultMode,
      status: room.status,
      generation: room.generation,
      currentIndex: room.currentIndex,
      revealedCount: room.revealedCount,
      startedAt: room.startedAt ?? null,
      endedAt: room.endedAt ?? null,
      host,
      members,
      pendingInvites,
      questions: questions.map((q) => ({
        _id: q._id,
        index: q.index,
        text: q.text,
        category: q.category,
        answered: q.answeredAt !== undefined,
      })),
      upcoming: upcoming
        ? { _id: upcoming._id, index: upcoming.index, text: upcoming.text, category: upcoming.category, answered: false }
        : null,
      me: {
        _id: me._id,
        isHost: room.hostId === me._id,
        isMember: membership !== null && membership.leftAt === undefined,
        inviteId: invite?._id ?? null,
        adultModeOptIn: me.adultModeOptIn,
      },
    };
  },
});

export const join = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const me = await requireProfile(ctx);
    const room = await ctx.db.get(roomId);
    if (!room || room.status === "ended") fail("This game has ended.");
    const membership = await getMembership(ctx, roomId, me._id);
    if (membership && membership.leftAt === undefined) return;

    const invite = await ctx.db
      .query("invites")
      .withIndex("by_to_status", (q) => q.eq("toId", me._id).eq("status", "pending"))
      .filter((q) => q.eq(q.field("roomId"), roomId))
      .first();
    if (!invite && !membership) fail("You need an invite to join this game.");

    const members = await activeMembers(ctx, roomId);
    if (members.length >= MAX_ROOM_MEMBERS) fail("This game is full.");

    if (invite) await ctx.db.patch(invite._id, { status: "accepted" });
    if (membership) {
      await ctx.db.patch(membership._id, { leftAt: undefined, joinedAt: Date.now() });
    } else {
      await ctx.db.insert("roomMembers", { roomId, userId: me._id, joinedAt: Date.now() });
    }
    // 18+ mode only works when everyone in the room has it on.
    if (room.adultMode && !me.adultModeOptIn) {
      await ctx.db.patch(roomId, { adultMode: false });
      await ctx.scheduler.runAfter(0, internal.deck.generate, {
        roomId,
        fromIndex: room.revealedCount,
      });
    }
  },
});

export const decline = mutation({
  args: { inviteId: v.id("invites") },
  handler: async (ctx, { inviteId }) => {
    const me = await requireProfile(ctx);
    const invite = await ctx.db.get(inviteId);
    if (!invite || invite.toId !== me._id) fail("This invite isn't yours.");
    if (invite.status === "pending") await ctx.db.patch(inviteId, { status: "declined" });
  },
});

/** Open invites to games that haven't ended. */
export const myInvites = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const invites = await ctx.db
      .query("invites")
      .withIndex("by_to_status", (q) => q.eq("toId", me._id).eq("status", "pending"))
      .collect();
    const out = [];
    for (const inv of invites) {
      const room = await ctx.db.get(inv.roomId);
      if (!room || room.status === "ended") continue;
      const from = await ctx.db.get(inv.fromId);
      const custom = room.customGameId ? await ctx.db.get(room.customGameId) : null;
      const members = await activeMembers(ctx, room._id);
      out.push({
        inviteId: inv._id,
        roomId: room._id,
        title: roomTitle(room, custom?.name),
        fromName: from?.name ?? "A friend",
        memberCount: members.length,
        status: room.status,
      });
    }
    return out;
  },
});

/** A game you're still part of, so home can offer to go back to it. */
export const current = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const memberships = await ctx.db
      .query("roomMembers")
      .withIndex("by_user", (q) => q.eq("userId", me._id))
      .order("desc")
      .take(10);
    for (const m of memberships) {
      if (m.leftAt !== undefined) continue;
      const room = await ctx.db.get(m.roomId);
      // Solo puzzles can sit for days, so home offers those separately (`puzzles.unfinished`).
      if (room && room.status !== "ended" && !room.solo) {
        const custom = room.customGameId ? await ctx.db.get(room.customGameId) : null;
        return {
          roomId: room._id,
          title: roomTitle(room, custom?.name),
          status: room.status,
          game: room.game ?? ("deck" as const),
        };
      }
    }
    return null;
  },
});

export const start = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const { me, room } = await requireHost(ctx, roomId);
    if (room.status !== "lobby") return;
    await ctx.db.patch(roomId, { status: "live", startedAt: Date.now(), revealedCount: room.game === "puzzle" ? 0 : 1, currentIndex: 0 });
    const { pending } = await seatsTaken(ctx, roomId);
    if (pending.length > 0) {
      await ctx.scheduler.runAfter(0, internal.notify.send, {
        userIds: pending.map((p) => p.toId),
        title: `${me.name} started the game`,
        body: `${await titleFor(ctx, room)} is live. Join while there's space.`,
        data: { type: "roomOpened", roomId },
      });
    }
  },
});

export async function endRoom(ctx: MutationCtx, roomId: Id<"rooms">) {
  await ctx.db.patch(roomId, { status: "ended", endedAt: Date.now() });
  const pending = await ctx.db
    .query("invites")
    .withIndex("by_room", (q) => q.eq("roomId", roomId).eq("status", "pending"))
    .collect();
  for (const inv of pending) await ctx.db.patch(inv._id, { status: "expired" });
  await closePuzzle(ctx, roomId);
  await presence.removeRoom(ctx, roomId);
}

/** Stops app versions without puzzles from running the deck in a puzzle room. */
function requireDeck(room: Doc<"rooms">) {
  if (room.game === "puzzle") fail("This is a jigsaw puzzle. Update R to play it.");
}

/** Host moves everyone to the next card. Past the last card, the game ends. */
export const next = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const { room } = await requireHost(ctx, roomId);
    requireDeck(room);
    if (room.status !== "live") return;
    const current = await ctx.db
      .query("questions")
      .withIndex("by_room_index", (q) => q.eq("roomId", roomId).eq("index", room.currentIndex))
      .unique();
    if (current && current.answeredAt === undefined) {
      await ctx.db.patch(current._id, { answeredAt: Date.now() });
    }
    const nextIndex = room.currentIndex + 1;
    if (nextIndex >= room.questionLimit) {
      await endRoom(ctx, roomId);
      return;
    }
    const exists = await ctx.db
      .query("questions")
      .withIndex("by_room_index", (q) => q.eq("roomId", roomId).eq("index", nextIndex))
      .unique();
    if (!exists) fail("The next question is still being written. Try again in a moment.");
    await ctx.db.patch(roomId, {
      currentIndex: nextIndex,
      revealedCount: Math.max(room.revealedCount, nextIndex + 1),
    });
  },
});

/** Host takes everyone to a card they've already seen. */
export const goTo = mutation({
  args: { roomId: v.id("rooms"), index: v.number() },
  handler: async (ctx, { roomId, index }) => {
    const { room } = await requireHost(ctx, roomId);
    requireDeck(room);
    if (room.status !== "live") return;
    if (index < 0 || index >= room.revealedCount) fail("You can only go back to cards you've seen.");
    await ctx.db.patch(roomId, { currentIndex: index });
  },
});

export const end = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const { room } = await requireHost(ctx, roomId);
    if (room.status !== "ended") await endRoom(ctx, roomId);
  },
});

async function handOver(ctx: MutationCtx, room: Doc<"rooms">, newHostId: Id<"profiles">, oldHostName: string) {
  await ctx.db.patch(room._id, { hostId: newHostId });
  await ctx.scheduler.runAfter(0, internal.notify.send, {
    userIds: [newHostId],
    title: "You're now the host",
    body: room.game === "puzzle" ? `${oldHostName} left the puzzle.` : `${oldHostName} left, so the deck is yours.`,
    data: { type: "nowHost", roomId: room._id },
  });
}

export const leave = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const { me, room, membership } = await requireActiveMember(ctx, roomId);
    if (room.game === "puzzle" && room.status === "live") {
      await releaseHoldIn(ctx, roomId, me._id);
      // The last person out keeps their seat, so the puzzle is still there to come back to.
      if ((await activeMembers(ctx, roomId)).length === 1) return;
    }
    await ctx.db.patch(membership._id, { leftAt: Date.now() });
    if (room.status === "ended") return;
    const remaining = (await activeMembers(ctx, roomId)).sort((a, b) => a.joinedAt - b.joinedAt);
    const nextHost = remaining[0];
    if (!nextHost) {
      await endRoom(ctx, roomId);
      return;
    }
    if (room.hostId === me._id) await handOver(ctx, room, nextHost.userId, me.name);
  },
});

/**
 * Called by players when the host looks disconnected. If the host really is
 * gone, control passes to the earliest-joined person who is still online.
 */
export const claimHost = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const { room } = await requireActiveMember(ctx, roomId);
    if (room.status === "ended") return;
    const states = await presence.listRoom(ctx, roomId);
    const hostState = states.find((s) => s.userId === room.hostId);
    if (hostState?.online) return;
    if (hostState && Date.now() - hostState.lastDisconnected < HOST_GONE_MS) return;
    const online = new Set(states.filter((s) => s.online).map((s) => s.userId));
    const candidates = (await activeMembers(ctx, roomId))
      .filter((m) => m.userId !== room.hostId && online.has(m.userId))
      .sort((a, b) => a.joinedAt - b.joinedAt);
    const nextHost = candidates[0];
    if (!nextHost) return;
    const oldHost = await ctx.db.get(room.hostId);
    const oldMembership = await getMembership(ctx, roomId, room.hostId);
    if (oldMembership && oldMembership.leftAt === undefined) {
      await releaseHoldIn(ctx, roomId, room.hostId);
      await ctx.db.patch(oldMembership._id, { leftAt: Date.now() });
    }
    await handOver(ctx, room, nextHost.userId, oldHost?.name ?? "The host");
  },
});

/** Host turns 18+ mode on or off. On needs everyone in the room to have opted in. */
export const setAdultMode = mutation({
  args: { roomId: v.id("rooms"), on: v.boolean() },
  handler: async (ctx, { roomId, on }) => {
    const { room } = await requireHost(ctx, roomId);
    requireDeck(room);
    if (room.adultMode === on || room.status === "ended") return;
    if (on) {
      for (const m of await activeMembers(ctx, roomId)) {
        const p = await ctx.db.get(m.userId);
        if (!p?.adultModeOptIn) fail("Everyone in the room needs 18+ mode turned on in their settings.");
      }
    }
    await ctx.db.patch(roomId, { adultMode: on });
    await ctx.scheduler.runAfter(0, internal.deck.generate, { roomId, fromIndex: room.revealedCount });
  },
});

/** The other players in a room, for the history cards. */
async function otherPlayers(ctx: QueryCtx, roomId: Id<"rooms">, meId: Id<"profiles">) {
  const others: PublicProfile[] = [];
  for (const m of await ctx.db
    .query("roomMembers")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect()) {
    if (m.userId === meId) continue;
    const p = await ctx.db.get(m.userId);
    if (p) others.push(await publicProfile(ctx, p));
  }
  return others;
}

/**
 * Finished games you played in, newest first, a page at a time. A page can
 * come back with fewer games than asked for: rooms that haven't ended are
 * skipped.
 */
export const historyPage = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const me = await requireProfile(ctx);
    const memberships = await ctx.db
      .query("roomMembers")
      .withIndex("by_user", (q) => q.eq("userId", me._id))
      .order("desc")
      .paginate(paginationOpts);
    const page = [];
    for (const m of memberships.page) {
      const room = await ctx.db.get(m.roomId);
      if (!room || room.status !== "ended") continue;
      const others = await otherPlayers(ctx, room._id, me._id);
      const custom = room.customGameId ? await ctx.db.get(room.customGameId) : null;
      page.push({
        roomId: room._id,
        title: roomTitle(room, custom?.name),
        puzzle: await puzzleSummary(ctx, room),
        categories: room.categories,
        with: others.map((o) => o.name),
        people: others,
        questionsPlayed: room.revealedCount,
        questionLimit: room.questionLimit,
        startedAt: room.startedAt ?? room.createdAt,
        endedAt: room.endedAt ?? room.createdAt,
      });
    }
    return { ...memberships, page };
  },
});

/**
 * The 30 most recent finished games. Kept for app versions from before
 * `historyPage`; remove once they have all updated.
 */
export const history = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const memberships = await ctx.db
      .query("roomMembers")
      .withIndex("by_user", (q) => q.eq("userId", me._id))
      .order("desc")
      .take(30);
    const out = [];
    for (const m of memberships) {
      const room = await ctx.db.get(m.roomId);
      if (!room || room.status !== "ended") continue;
      const others: PublicProfile[] = [];
      for (const om of await ctx.db
        .query("roomMembers")
        .withIndex("by_room", (q) => q.eq("roomId", room._id))
        .collect()) {
        if (om.userId === me._id) continue;
        const p = await ctx.db.get(om.userId);
        if (p) others.push(await publicProfile(ctx, p));
      }
      const custom = room.customGameId ? await ctx.db.get(room.customGameId) : null;
      out.push({
        roomId: room._id,
        title: roomTitle(room, custom?.name),
        categories: room.categories,
        with: others.map((o) => o.name),
        people: others,
        questionsPlayed: room.revealedCount,
        questionLimit: room.questionLimit,
        startedAt: room.startedAt ?? room.createdAt,
        endedAt: room.endedAt ?? room.createdAt,
      });
    }
    return out;
  },
});

/** Totals across every finished game you played in, for the History summary. */
export const historyStats = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    let games = 0;
    let questions = 0;
    const people = new Set<string>();
    for await (const m of ctx.db.query("roomMembers").withIndex("by_user", (q) => q.eq("userId", me._id))) {
      const room = await ctx.db.get(m.roomId);
      if (!room || room.status !== "ended") continue;
      games++;
      questions += room.revealedCount;
      for (const om of await ctx.db
        .query("roomMembers")
        .withIndex("by_room", (q) => q.eq("roomId", room._id))
        .collect()) {
        if (om.userId !== me._id) people.add(om.userId);
      }
    }
    return { games, questions, people: people.size };
  },
});

/** Used by the Agora token action to check the caller is in the room. */
export const agoraAccess = internalQuery({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const { me, room } = await requireActiveMember(ctx, roomId);
    if (room.status === "ended") fail("This game has ended.");
    if (room.solo) fail("Solo puzzles don't have a call.");
    return { channel: room._id as string, uid: agoraUid(me._id) };
  },
});
