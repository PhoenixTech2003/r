import { Agent } from "@convex-dev/agent";
import { deepseek } from "@ai-sdk/deepseek";
import { v } from "convex/values";
import { z } from "zod";
import { CATEGORIES, type CategoryId } from "@r/shared";
import { components, internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { FALLBACK_QUESTIONS } from "./fallback";
import { categoryId } from "./schema";

const writer = new Agent(components.agent, {
  name: "Question writer",
  languageModel: deepseek("deepseek-v4-flash"),
  instructions: [
    "You write conversation questions for R, an app where couples and friends talk face to face over video.",
    "Every question is open-ended (never yes/no), one sentence, written to the other person using 'you', 'we' or 'us'.",
    "Questions are warm and specific, never generic or cheesy. No numbering, no quotes, no emoji.",
    "Romance & Intimacy questions stay suggestive, never explicit: attraction, affection, closeness, comfort and boundaries.",
  ].join("\n"),
});

const ADULT_RULE =
  "18+ mode is on: Romance & Intimacy questions may be more intimate and flirtatious, about desire and physical closeness, " +
  "but never graphic or sexually explicit.";

/** Spread `count` slots evenly across categories, interleaved. */
function plan(categories: CategoryId[], count: number): CategoryId[] {
  const out: CategoryId[] = [];
  for (let i = 0; i < count; i++) out.push(categories[i % categories.length]!);
  return out;
}

export const context = internalQuery({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, { roomId }) => {
    const room = await ctx.db.get(roomId);
    if (!room) return null;
    // Avoid repeating questions the host has played recently.
    const recent = await ctx.db
      .query("roomMembers")
      .withIndex("by_user", (q) => q.eq("userId", room.hostId))
      .order("desc")
      .take(6);
    const avoid: string[] = [];
    for (const m of recent) {
      const qs = await ctx.db
        .query("questions")
        .withIndex("by_room_index", (q) => q.eq("roomId", m.roomId))
        .collect();
      avoid.push(...qs.map((q) => q.text));
    }
    return {
      categories: room.categories,
      adultMode: room.adultMode,
      questionLimit: room.questionLimit,
      hostId: room.hostId,
      avoid: avoid.slice(0, 80),
    };
  },
});

export const save = internalMutation({
  args: {
    roomId: v.id("rooms"),
    fromIndex: v.number(),
    questions: v.array(v.object({ text: v.string(), category: categoryId })),
    source: v.union(v.literal("ready"), v.literal("fallback")),
  },
  handler: async (ctx, { roomId, fromIndex, questions, source }) => {
    const room = await ctx.db.get(roomId);
    if (!room) return;
    // Never replace a card people have already seen.
    const start = Math.max(fromIndex, room.revealedCount);
    const old = await ctx.db
      .query("questions")
      .withIndex("by_room_index", (q) => q.eq("roomId", roomId).gte("index", start))
      .collect();
    for (const q of old) await ctx.db.delete(q._id);
    const offset = start - fromIndex;
    for (let i = offset; i < questions.length; i++) {
      const q = questions[i]!;
      await ctx.db.insert("questions", { roomId, index: fromIndex + i, text: q.text, category: q.category });
    }
    await ctx.db.patch(roomId, { generation: source });
  },
});

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Deals each category's built-in questions in a shuffled order, using ones this
 * group hasn't seen first. Only repeats once a category's whole set is used up.
 */
function fallbackFor(slots: CategoryId[], avoid: Set<string>) {
  const queues = new Map<CategoryId, string[]>();
  return slots.map((category) => {
    let queue = queues.get(category);
    if (!queue?.length) {
      const pool = FALLBACK_QUESTIONS[category];
      const fresh = pool.filter((t) => !avoid.has(t));
      queue = shuffle(!queue && fresh.length ? fresh : pool);
      queues.set(category, queue);
    }
    return { text: queue.shift()!, category };
  });
}

/** Writes the room's questions from `fromIndex` to the end of the deck. */
export const generate = internalAction({
  args: { roomId: v.id("rooms"), fromIndex: v.number() },
  handler: async (ctx, { roomId, fromIndex }) => {
    const info = await ctx.runQuery(internal.deck.context, { roomId });
    if (!info) return;
    const count = info.questionLimit - fromIndex;
    if (count <= 0) return;
    const slots = plan(info.categories, count);
    const avoid = new Set(info.avoid);

    const wanted = info.categories
      .map((id) => {
        const n = slots.filter((s) => s === id).length;
        const c = CATEGORIES[id];
        return `- ${id} (${c.name}): ${n} question(s). ${c.description} Example: "${c.sample}"`;
      })
      .join("\n");

    try {
      if (!process.env.DEEPSEEK_API_KEY) throw new Error("DEEPSEEK_API_KEY is not set");
      const { object } = await writer.generateObject(
        ctx,
        // The agent needs a user or thread; nothing is stored (saveMessages: "none").
        { userId: info.hostId },
        {
          // V4 thinks by default; deepseek-chat (which this replaces) didn't.
          providerOptions: { deepseek: { thinking: { type: "disabled" } } },
          schema: z.object({
            questions: z.array(z.object({ category: z.enum(info.categories as [CategoryId, ...CategoryId[]]), text: z.string() })),
          }),
          prompt: [
            `Write exactly ${count} new questions, with these counts per category:`,
            wanted,
            info.adultMode ? ADULT_RULE : "",
            info.avoid.length ? `Don't repeat or closely echo any of these:\n${info.avoid.join("\n")}` : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
        { storageOptions: { saveMessages: "none" } },
      );
      // Order the model's questions to match the interleaved plan; fill gaps from the fallback set.
      const byCategory = new Map<CategoryId, string[]>();
      for (const q of object.questions) {
        const text = q.text.trim();
        if (!text || avoid.has(text)) continue;
        byCategory.set(q.category, [...(byCategory.get(q.category) ?? []), text]);
      }
      const backup = fallbackFor(slots, avoid);
      const questions = slots.map((category, i) => {
        const text = byCategory.get(category)?.shift();
        return text ? { text, category } : backup[i]!;
      });
      await ctx.runMutation(internal.deck.save, { roomId, fromIndex, questions, source: "ready" });
    } catch (err) {
      console.error("Question generation failed, using fallback questions", err);
      await ctx.runMutation(internal.deck.save, {
        roomId,
        fromIndex,
        questions: fallbackFor(slots, avoid),
        source: "fallback",
      });
    }
  },
});
