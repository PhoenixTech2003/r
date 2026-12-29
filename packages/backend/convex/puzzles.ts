import { v } from "convex/values";
import {
  PUZZLE_IMAGE_MAX_BYTES,
  PUZZLE_SIZES,
  clampOffset,
  puzzleGrid,
  puzzleImageProblem,
  scatterPieces,
  settleGroup,
} from "@r/shared";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { fail, getMembership, requireActiveMember, requireProfile } from "./lib";
import { dragOf, photoUrl, puzzleFor, releaseHold, removePhoto } from "./puzzleHelpers";
import { endRoom, sendInvites } from "./rooms";

/** A held group is put down if its holder goes quiet for this long. */
const HOLD_MS = 15_000;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireProfile(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Opens a puzzle room. Solo puzzles start at once; the others open a lobby. */
export const create = mutation({
  args: {
    imageId: v.id("_storage"),
    width: v.number(),
    height: v.number(),
    pieces: v.number(),
    solo: v.boolean(),
    inviteeIds: v.array(v.id("profiles")),
  },
  handler: async (ctx, { imageId, width, height, pieces, solo, inviteeIds }) => {
    const me = await requireProfile(ctx);
    if (!(PUZZLE_SIZES as readonly number[]).includes(pieces)) fail("Pick a puzzle size.");
    if (solo && inviteeIds.length > 0) fail("Solo puzzles are just for you.");
    const problem = puzzleImageProblem(width, height);
    if (problem) fail(problem);
    const file = await ctx.db.system.get(imageId);
    if (!file) fail("That photo didn't upload. Try again.");
    if (!PHOTO_TYPES.includes(file.contentType ?? "")) fail("Choose a JPEG, PNG or WebP photo.");
    if (file.size > PUZZLE_IMAGE_MAX_BYTES) fail("That photo is too large.");
    // Each puzzle owns its photo, so deleting one never breaks another.
    const used = await ctx.db
      .query("puzzles")
      .withIndex("by_image", (q) => q.eq("imageId", imageId))
      .first();
    if (used) fail("That photo is already in a puzzle. Pick it again to start a new one.");

    const now = Date.now();
    const roomId = await ctx.db.insert("rooms", {
      hostId: me._id,
      game: "puzzle",
      solo,
      // Rooms always have a deck's fields. App versions without puzzles read these.
      mode: "standard",
      categories: ["fun"],
      questionLimit: 1,
      adultMode: false,
      generation: "ready",
      currentIndex: 0,
      revealedCount: 0,
      status: solo ? "live" : "lobby",
      createdAt: now,
      startedAt: solo ? now : undefined,
    });
    await ctx.db.insert("roomMembers", { roomId, userId: me._id, joinedAt: now });

    const spec = { width, height, ...puzzleGrid(pieces, width, height), seed: Math.floor(Math.random() * 2 ** 32) };
    const offsets = scatterPieces(spec, Math.random);
    const puzzleId = await ctx.db.insert("puzzles", {
      roomId,
      ownerId: me._id,
      imageId,
      ...spec,
      pieceCount: offsets.length,
      groupsLeft: offsets.length,
    });
    for (const [piece, offset] of offsets.entries()) {
      await ctx.db.insert("puzzleGroups", { puzzleId, pieces: [piece], ...offset, z: piece });
    }
    if (!solo) await sendInvites(ctx, (await ctx.db.get(roomId))!, me, inviteeIds);
    return roomId;
  },
});

/** The caller's puzzle, or null when they aren't (or are no longer) in the room. */
async function visiblePuzzle(ctx: QueryCtx, roomId: Id<"rooms">, activeOnly: boolean) {
  const me = await requireProfile(ctx);
  const membership = await getMembership(ctx, roomId, me._id);
  if (!membership || (activeOnly && membership.leftAt !== undefined)) return null;
  const puzzle = await puzzleFor(ctx, roomId);
  return puzzle ? { me, puzzle } : null;
}

export const get = query({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const found = await visiblePuzzle(ctx, roomId, false);
    if (!found) return null;
    const { me, puzzle } = found;
    return {
      _id: puzzle._id,
      width: puzzle.width,
      height: puzzle.height,
      rows: puzzle.rows,
      cols: puzzle.cols,
      seed: puzzle.seed,
      pieceCount: puzzle.pieceCount,
      groupsLeft: puzzle.groupsLeft,
      imageUrl: await photoUrl(ctx, puzzle),
      isOwner: puzzle.ownerId === me._id,
    };
  },
});

export const groups = query({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const found = await visiblePuzzle(ctx, roomId, true);
    if (!found) return [];
    const rows = await ctx.db
      .query("puzzleGroups")
      .withIndex("by_puzzle", (q) => q.eq("puzzleId", found.puzzle._id))
      .collect();
    return rows.map((g) => ({
      _id: g._id,
      pieces: g.pieces,
      dx: g.dx,
      dy: g.dy,
      z: g.z,
      heldBy: g.heldBy ?? null,
    }));
  },
});

/** Where other people are dragging things right now. */
export const drags = query({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const found = await visiblePuzzle(ctx, roomId, true);
    if (!found) return [];
    const rows = await ctx.db
      .query("puzzleDrags")
      .withIndex("by_puzzle", (q) => q.eq("puzzleId", found.puzzle._id))
      .collect();
    return rows
      .filter((d) => d.userId !== found.me._id)
      .map((d) => ({ userId: d.userId, groupId: d.groupId, dx: d.dx, dy: d.dy }));
  },
});

/** Puzzles you started or joined that aren't finished, newest first. */
export const unfinished = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    const memberships = await ctx.db
      .query("roomMembers")
      .withIndex("by_user", (q) => q.eq("userId", me._id))
      .order("desc")
      .take(50);
    const out = [];
    for (const m of memberships) {
      const room = await ctx.db.get(m.roomId);
      if (!room || room.game !== "puzzle" || room.status === "ended") continue;
      const puzzle = await puzzleFor(ctx, room._id);
      if (!puzzle) continue;
      out.push({
        roomId: room._id,
        solo: room.solo ?? false,
        pieceCount: puzzle.pieceCount,
        groupsLeft: puzzle.groupsLeft,
        imageUrl: await photoUrl(ctx, puzzle),
      });
    }
    return out;
  },
});

/** A group in a live puzzle the caller is playing, or null if it has joined another. */
async function playableGroup(ctx: MutationCtx, groupId: Id<"puzzleGroups">) {
  const me = await requireProfile(ctx);
  const group = await ctx.db.get(groupId);
  if (!group) return null;
  const puzzle = await ctx.db.get(group.puzzleId);
  if (!puzzle) return null;
  const { room } = await requireActiveMember(ctx, puzzle.roomId);
  if (room.status !== "live") fail("This puzzle isn't being played right now.");
  return { me, group, puzzle };
}

function heldByOther(group: Doc<"puzzleGroups">, meId: Id<"profiles">) {
  return group.heldBy !== undefined && group.heldBy !== meId && (group.heldUntil ?? 0) > Date.now();
}

function requirePosition(dx: number, dy: number) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) fail("That move didn't work. Try again.");
}

/** Picks up a group so nobody else can move it. Returns false if someone got there first. */
export const grab = mutation({
  args: { groupId: v.id("puzzleGroups") },
  handler: async (ctx, { groupId }) => {
    const found = await playableGroup(ctx, groupId);
    if (!found || heldByOther(found.group, found.me._id)) return false;
    const { me, puzzle } = found;
    // Put down anything still held, by me or by someone who dropped out holding this.
    await releaseHold(ctx, puzzle._id, me._id);
    const previous = found.group.heldBy;
    if (previous && previous !== me._id) await releaseHold(ctx, puzzle._id, previous);
    const group = (await ctx.db.get(groupId))!;
    await ctx.db.patch(groupId, { heldBy: me._id, heldUntil: Date.now() + HOLD_MS });
    await ctx.db.insert("puzzleDrags", { puzzleId: puzzle._id, userId: me._id, groupId, dx: group.dx, dy: group.dy });
    await ctx.scheduler.runAfter(HOLD_MS + 100, internal.puzzles.expireHold, { groupId, userId: me._id });
    return true;
  },
});

/** Shows the others where a held group is. Sent several times a second, so it stays small. */
export const drag = mutation({
  args: { groupId: v.id("puzzleGroups"), dx: v.number(), dy: v.number() },
  handler: async (ctx, { groupId, dx, dy }) => {
    requirePosition(dx, dy);
    const found = await playableGroup(ctx, groupId);
    if (!found || found.group.heldBy !== found.me._id) return;
    const { me, group, puzzle } = found;
    const row = await dragOf(ctx, puzzle._id, me._id);
    if (row?.groupId !== groupId) return;
    await ctx.db.patch(row._id, clampOffset(puzzle, group.pieces, dx, dy));
    // Writing the group resends the table to everyone, so only do it when the hold is running out.
    if ((group.heldUntil ?? 0) - Date.now() < HOLD_MS / 2) {
      await ctx.db.patch(groupId, { heldUntil: Date.now() + HOLD_MS });
    }
  },
});

/** Puts a group down and joins whatever it fits. The last join ends the game. */
export const drop = mutation({
  args: { groupId: v.id("puzzleGroups"), dx: v.number(), dy: v.number() },
  handler: async (ctx, { groupId, dx, dy }) => {
    requirePosition(dx, dy);
    const found = await playableGroup(ctx, groupId);
    if (!found || heldByOther(found.group, found.me._id)) return;
    const { me, puzzle } = found;
    const all = await ctx.db
      .query("puzzleGroups")
      .withIndex("by_puzzle", (q) => q.eq("puzzleId", puzzle._id))
      .collect();
    const result = settleGroup(puzzle, all, groupId, dx, dy);
    if (!result) return;
    const { absorbed, ...landed } = result;
    await ctx.db.patch(groupId, { ...landed, heldBy: undefined, heldUntil: undefined });
    const mine = await dragOf(ctx, puzzle._id, me._id);
    if (mine?.groupId === groupId) await ctx.db.delete(mine._id);
    if (absorbed.length === 0) return;
    for (const g of absorbed) await ctx.db.delete(g._id);
    const groupsLeft = all.length - absorbed.length;
    await ctx.db.patch(puzzle._id, { groupsLeft });
    if (groupsLeft === 1) await endRoom(ctx, puzzle.roomId);
  },
});

/** Puts a group down if its holder disconnected without letting go. */
export const expireHold = internalMutation({
  args: { groupId: v.id("puzzleGroups"), userId: v.id("profiles") },
  handler: async (ctx, { groupId, userId }) => {
    const group = await ctx.db.get(groupId);
    if (!group || group.heldBy !== userId) return;
    const left = (group.heldUntil ?? 0) - Date.now();
    if (left > 0) {
      await ctx.scheduler.runAfter(left + 100, internal.puzzles.expireHold, { groupId, userId });
      return;
    }
    await releaseHold(ctx, group.puzzleId, userId);
  },
});

/** The person who added the photo can take it down once the game is over. */
export const deletePhoto = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const me = await requireProfile(ctx);
    const puzzle = await puzzleFor(ctx, roomId);
    if (!puzzle || puzzle.ownerId !== me._id) fail("This photo isn't yours.");
    const room = await ctx.db.get(roomId);
    if (room && room.status !== "ended") fail("End the puzzle first.");
    await removePhoto(ctx, puzzle);
  },
});

export const deleteOldPhoto = internalMutation({
  args: { puzzleId: v.id("puzzles") },
  handler: async (ctx, { puzzleId }) => {
    const puzzle = await ctx.db.get(puzzleId);
    if (puzzle) await removePhoto(ctx, puzzle);
  },
});

export const reportPhoto = mutation({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const me = await requireProfile(ctx);
    const puzzle = await puzzleFor(ctx, roomId);
    if (!puzzle || !(await getMembership(ctx, roomId, me._id))) fail("You're not in this game.");
    if (puzzle.ownerId === me._id) fail("This is your own photo.");
    const reports = await ctx.db
      .query("reports")
      .withIndex("by_puzzle", (q) => q.eq("puzzleId", puzzle._id))
      .collect();
    if (reports.some((r) => r.reporterId === me._id)) return;
    await ctx.db.insert("reports", {
      reporterId: me._id,
      reportedId: puzzle.ownerId,
      puzzleId: puzzle._id,
      reason: "Puzzle photo",
      status: "open",
      createdAt: Date.now(),
    });
  },
});
