import { v } from "convex/values";
import { ADULT_MIN_AGE, USERNAME_PATTERN, ageFrom } from "@r/shared";
import { mutation, query } from "./_generated/server";
import { authId, fail, getProfile, isBlockedEitherWay, publicProfile, requireProfile } from "./lib";

function normaliseUsername(raw: string) {
  const u = raw.trim().replace(/^@/, "").toLowerCase();
  if (!USERNAME_PATTERN.test(u)) {
    fail("Usernames are 3 to 20 characters: letters, numbers, dots and underscores.");
  }
  return u;
}

/** The signed-in user's own profile, or null if they haven't set one up yet. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const p = await getProfile(ctx);
    if (!p) return null;
    return {
      ...p,
      avatarUrl: p.avatarId ? await ctx.storage.getUrl(p.avatarId) : null,
      isAdult: ageFrom(p.birthDate) >= ADULT_MIN_AGE,
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    username: v.string(),
    birthDate: v.number(),
    avatarId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const id = await authId(ctx);
    if (!id) fail("Sign in first.");
    if (await getProfile(ctx)) fail("You already have a profile.");
    const name = args.name.trim();
    if (!name) fail("Add a display name.");
    const username = normaliseUsername(args.username);
    const taken = await ctx.db
      .query("profiles")
      .withIndex("by_usernameLower", (q) => q.eq("usernameLower", username))
      .unique();
    if (taken) fail(`@${username} is taken. Try another username.`);
    if (args.birthDate > Date.now()) fail("Check your birth date.");
    return await ctx.db.insert("profiles", {
      authId: id,
      name,
      username,
      usernameLower: username,
      avatarId: args.avatarId,
      birthDate: args.birthDate,
      adultModeOptIn: false,
      notifyFriendOnline: false,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: { name: v.optional(v.string()), avatarId: v.optional(v.id("_storage")) },
  handler: async (ctx, args) => {
    const me = await requireProfile(ctx);
    const patch: { name?: string; avatarId?: typeof args.avatarId } = {};
    if (args.name !== undefined) {
      const name = args.name.trim();
      if (!name) fail("Add a display name.");
      patch.name = name;
    }
    if (args.avatarId !== undefined) {
      if (me.avatarId) await ctx.storage.delete(me.avatarId);
      patch.avatarId = args.avatarId;
    }
    await ctx.db.patch(me._id, patch);
  },
});

export const generateAvatarUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    if (!(await authId(ctx))) fail("Sign in first.");
    return await ctx.storage.generateUploadUrl();
  },
});

export const setAdultMode = mutation({
  args: { on: v.boolean() },
  handler: async (ctx, { on }) => {
    const me = await requireProfile(ctx);
    if (on && ageFrom(me.birthDate) < ADULT_MIN_AGE) {
      fail("18+ mode is only for people 18 and older.");
    }
    await ctx.db.patch(me._id, { adultModeOptIn: on });
  },
});

export const setNotifyFriendOnline = mutation({
  args: { on: v.boolean() },
  handler: async (ctx, { on }) => {
    const me = await requireProfile(ctx);
    await ctx.db.patch(me._id, { notifyFriendOnline: on });
  },
});

/** Find people by username prefix. Hides yourself and anyone blocked either way. */
export const search = query({
  args: { q: v.string() },
  handler: async (ctx, { q }) => {
    const me = await requireProfile(ctx);
    const term = q.trim().replace(/^@/, "").toLowerCase();
    if (term.length < 2) return [];
    const byPrefix = await ctx.db
      .query("profiles")
      .withIndex("by_usernameLower", (x) =>
        x.gte("usernameLower", term).lt("usernameLower", term + "￿"),
      )
      .take(20);
    const results = [];
    for (const p of byPrefix) {
      if (p._id === me._id) continue;
      if (await isBlockedEitherWay(ctx, me._id, p._id)) continue;
      results.push(await publicProfile(ctx, p));
    }
    return results;
  },
});
