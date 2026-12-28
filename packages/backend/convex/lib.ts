import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

type Ctx = QueryCtx | MutationCtx;

export function fail(message: string): never {
  throw new ConvexError(message);
}

/** The signed-in user's Better Auth id, or null. */
export async function authId(ctx: Ctx): Promise<string | null> {
  const identity = await ctx.auth.getUserIdentity();
  return identity?.subject ?? null;
}

export async function getProfile(ctx: Ctx): Promise<Doc<"profiles"> | null> {
  const id = await authId(ctx);
  if (!id) return null;
  return await ctx.db
    .query("profiles")
    .withIndex("by_authId", (q) => q.eq("authId", id))
    .unique();
}

export async function requireProfile(ctx: Ctx): Promise<Doc<"profiles">> {
  const profile = await getProfile(ctx);
  if (!profile) fail("Sign in and set up your profile first.");
  return profile;
}

export function pairKey(a: Id<"profiles">, b: Id<"profiles">) {
  return a < b ? { userA: a, userB: b } : { userA: b, userB: a };
}

export async function getFriendship(ctx: Ctx, a: Id<"profiles">, b: Id<"profiles">) {
  const { userA, userB } = pairKey(a, b);
  return await ctx.db
    .query("friendships")
    .withIndex("by_pair", (q) => q.eq("userA", userA).eq("userB", userB))
    .unique();
}

export async function areFriends(ctx: Ctx, a: Id<"profiles">, b: Id<"profiles">) {
  const f = await getFriendship(ctx, a, b);
  return f?.status === "accepted";
}

/** True if either person has blocked the other. */
export async function isBlockedEitherWay(ctx: Ctx, a: Id<"profiles">, b: Id<"profiles">) {
  const ab = await ctx.db
    .query("blocks")
    .withIndex("by_pair", (q) => q.eq("blockerId", a).eq("blockedId", b))
    .unique();
  if (ab) return true;
  const ba = await ctx.db
    .query("blocks")
    .withIndex("by_pair", (q) => q.eq("blockerId", b).eq("blockedId", a))
    .unique();
  return ba !== null;
}

export async function activeMembers(ctx: Ctx, roomId: Id<"rooms">) {
  const all = await ctx.db
    .query("roomMembers")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  return all.filter((m) => m.leftAt === undefined);
}

export async function getMembership(ctx: Ctx, roomId: Id<"rooms">, userId: Id<"profiles">) {
  return await ctx.db
    .query("roomMembers")
    .withIndex("by_room_user", (q) => q.eq("roomId", roomId).eq("userId", userId))
    .unique();
}

export async function requireActiveMember(ctx: Ctx, roomId: Id<"rooms">) {
  const me = await requireProfile(ctx);
  const room = await ctx.db.get(roomId);
  if (!room) fail("This game doesn't exist.");
  const membership = await getMembership(ctx, roomId, me._id);
  if (!membership || membership.leftAt !== undefined) fail("You're not in this game.");
  return { me, room, membership };
}

export async function requireHost(ctx: Ctx, roomId: Id<"rooms">) {
  const result = await requireActiveMember(ctx, roomId);
  if (result.room.hostId !== result.me._id) fail("Only the host can do that.");
  return result;
}

export async function publicProfile(ctx: Ctx, p: Doc<"profiles">) {
  return {
    _id: p._id,
    name: p.name,
    username: p.username,
    avatarUrl: p.avatarId ? await ctx.storage.getUrl(p.avatarId) : null,
  };
}

export type PublicProfile = Awaited<ReturnType<typeof publicProfile>>;

// Only forward encrypted payloads to browser push services. Endpoints come from clients.
export function isPushEndpoint(endpoint: string) {
  const host = /^https:\/\/([a-z0-9.-]+)\/\S+$/.exec(endpoint)?.[1];
  if (!host) return false;
  return (
    host === "fcm.googleapis.com" ||
    host.endsWith(".push.services.mozilla.com") ||
    host.endsWith(".push.apple.com") ||
    host.endsWith(".notify.windows.com")
  );
}
