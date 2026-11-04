import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { fail, requireProfile } from "./lib";
import { categoryId } from "./schema";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireProfile(ctx);
    return await ctx.db
      .query("customGames")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .collect();
  },
});

export const create = mutation({
  args: { name: v.string(), categories: v.array(categoryId) },
  handler: async (ctx, { name, categories }) => {
    const me = await requireProfile(ctx);
    const unique = [...new Set(categories)];
    if (unique.length < 2) fail("Pick at least two categories for a custom mix.");
    const trimmed = name.trim();
    if (!trimmed) fail("Give your mix a name.");
    return await ctx.db.insert("customGames", {
      ownerId: me._id,
      name: trimmed,
      categories: unique,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("customGames") },
  handler: async (ctx, { id }) => {
    const me = await requireProfile(ctx);
    const game = await ctx.db.get(id);
    if (!game || game.ownerId !== me._id) fail("This custom game isn't yours.");
    await ctx.db.delete(id);
  },
});
