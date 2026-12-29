import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";

/** Puzzle photos are deleted this long after the game ends. */
const PHOTO_KEPT_MS = 30 * 24 * 60 * 60 * 1000;

type Ctx = QueryCtx | MutationCtx;

export async function puzzleFor(ctx: Ctx, roomId: Id<"rooms">) {
  return await ctx.db
    .query("puzzles")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
}

export async function dragOf(ctx: Ctx, puzzleId: Id<"puzzles">, userId: Id<"profiles">) {
  return await ctx.db
    .query("puzzleDrags")
    .withIndex("by_puzzle_user", (q) => q.eq("puzzleId", puzzleId).eq("userId", userId))
    .unique();
}

/** Puts down whatever someone is holding, where they last dragged it. */
export async function releaseHold(ctx: MutationCtx, puzzleId: Id<"puzzles">, userId: Id<"profiles">) {
  const drag = await dragOf(ctx, puzzleId, userId);
  if (!drag) return;
  const group = await ctx.db.get(drag.groupId);
  if (group?.heldBy === userId) {
    await ctx.db.patch(group._id, { dx: drag.dx, dy: drag.dy, heldBy: undefined, heldUntil: undefined });
  }
  await ctx.db.delete(drag._id);
}

export async function releaseHoldIn(ctx: MutationCtx, roomId: Id<"rooms">, userId: Id<"profiles">) {
  const puzzle = await puzzleFor(ctx, roomId);
  if (puzzle) await releaseHold(ctx, puzzle._id, userId);
}

/** Clears the table when the room ends, and books the photo's deletion. */
export async function closePuzzle(ctx: MutationCtx, roomId: Id<"rooms">) {
  const puzzle = await puzzleFor(ctx, roomId);
  if (!puzzle) return;
  for (const table of ["puzzleGroups", "puzzleDrags"] as const) {
    const rows = await ctx.db
      .query(table)
      .withIndex("by_puzzle", (q) => q.eq("puzzleId", puzzle._id))
      .collect();
    for (const row of rows) await ctx.db.delete(row._id);
  }
  await ctx.scheduler.runAfter(PHOTO_KEPT_MS, internal.puzzles.deleteOldPhoto, { puzzleId: puzzle._id });
}

/** Deletes the photo, or only hides it while a report about it is open. */
export async function removePhoto(ctx: MutationCtx, puzzle: Doc<"puzzles">) {
  if (!puzzle.imageId) return;
  const reports = await ctx.db
    .query("reports")
    .withIndex("by_puzzle", (q) => q.eq("puzzleId", puzzle._id))
    .collect();
  if (reports.some((r) => r.status === "open")) {
    await ctx.db.patch(puzzle._id, { imageHidden: true });
    return;
  }
  await ctx.storage.delete(puzzle.imageId);
  await ctx.db.patch(puzzle._id, { imageId: undefined });
}

export async function photoUrl(ctx: Ctx, puzzle: Doc<"puzzles">) {
  return puzzle.imageId && !puzzle.imageHidden ? await ctx.storage.getUrl(puzzle.imageId) : null;
}

/** What game lists and the room screen show about a puzzle. */
export async function puzzleSummary(ctx: Ctx, room: Doc<"rooms">) {
  if (room.game !== "puzzle") return null;
  const puzzle = await puzzleFor(ctx, room._id);
  return puzzle ? { pieceCount: puzzle.pieceCount, groupsLeft: puzzle.groupsLeft } : null;
}
