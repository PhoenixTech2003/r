import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const categoryId = v.union(
  v.literal("fun"),
  v.literal("memories"),
  v.literal("know"),
  v.literal("love"),
  v.literal("dreams"),
  v.literal("values"),
  v.literal("communication"),
  v.literal("romance"),
);

export default defineSchema({
  /** App profile, one per Better Auth user. Created on the profile setup screen. */
  profiles: defineTable({
    authId: v.string(),
    name: v.string(),
    username: v.string(),
    usernameLower: v.string(),
    avatarId: v.optional(v.id("_storage")),
    birthDate: v.number(),
    adultModeOptIn: v.boolean(),
    notifyFriendOnline: v.boolean(),
    lastOnlineNotifiedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_authId", ["authId"])
    .index("by_usernameLower", ["usernameLower"]),

  /** One row per pair. userA is always the smaller id so a pair has one row. */
  friendships: defineTable({
    userA: v.id("profiles"),
    userB: v.id("profiles"),
    status: v.union(v.literal("pending"), v.literal("accepted")),
    requestedBy: v.id("profiles"),
    createdAt: v.number(),
  })
    .index("by_pair", ["userA", "userB"])
    .index("by_userA", ["userA", "status"])
    .index("by_userB", ["userB", "status"]),

  blocks: defineTable({
    blockerId: v.id("profiles"),
    blockedId: v.id("profiles"),
    createdAt: v.number(),
  })
    .index("by_blocker", ["blockerId"])
    .index("by_pair", ["blockerId", "blockedId"]),

  reports: defineTable({
    reporterId: v.id("profiles"),
    reportedId: v.id("profiles"),
    messageId: v.optional(v.id("messages")),
    /** Set when the report is about a puzzle's photo. */
    puzzleId: v.optional(v.id("puzzles")),
    reason: v.string(),
    status: v.union(v.literal("open"), v.literal("reviewed")),
    createdAt: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_puzzle", ["puzzleId"]),

  customGames: defineTable({
    ownerId: v.id("profiles"),
    name: v.string(),
    categories: v.array(categoryId),
    createdAt: v.number(),
  }).index("by_owner", ["ownerId"]),

  rooms: defineTable({
    hostId: v.id("profiles"),
    /** Missing for question decks. Jigsaws keep their own state in `puzzles`. */
    game: v.optional(v.literal("puzzle")),
    /** A game for one: no lobby, invites or call. */
    solo: v.optional(v.boolean()),
    mode: v.union(v.literal("standard"), v.literal("custom")),
    categories: v.array(categoryId),
    customGameId: v.optional(v.id("customGames")),
    questionLimit: v.number(),
    adultMode: v.boolean(),
    status: v.union(v.literal("lobby"), v.literal("live"), v.literal("ended")),
    generation: v.union(v.literal("pending"), v.literal("ready"), v.literal("fallback")),
    currentIndex: v.number(),
    /** How many cards have been shown so far. The host can go back to any of them. */
    revealedCount: v.number(),
    createdAt: v.number(),
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
  }).index("by_status", ["status"]),

  roomMembers: defineTable({
    roomId: v.id("rooms"),
    userId: v.id("profiles"),
    joinedAt: v.number(),
    leftAt: v.optional(v.number()),
  })
    .index("by_room", ["roomId", "joinedAt"])
    .index("by_user", ["userId", "joinedAt"])
    .index("by_room_user", ["roomId", "userId"]),

  invites: defineTable({
    roomId: v.id("rooms"),
    fromId: v.id("profiles"),
    toId: v.id("profiles"),
    status: v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("declined"),
      v.literal("expired"),
    ),
    createdAt: v.number(),
  })
    .index("by_to_status", ["toId", "status"])
    .index("by_room", ["roomId", "status"]),

  questions: defineTable({
    roomId: v.id("rooms"),
    index: v.number(),
    text: v.string(),
    category: categoryId,
    /** Set when the host swipes past the card. */
    answeredAt: v.optional(v.number()),
  }).index("by_room_index", ["roomId", "index"]),

  /** One per jigsaw room. Clients cut the photo themselves from the grid and seed. */
  puzzles: defineTable({
    roomId: v.id("rooms"),
    ownerId: v.id("profiles"),
    /** Missing once the photo has been deleted. */
    imageId: v.optional(v.id("_storage")),
    /** The photo is kept for an open report, but nobody can see it. */
    imageHidden: v.optional(v.boolean()),
    width: v.number(),
    height: v.number(),
    rows: v.number(),
    cols: v.number(),
    seed: v.number(),
    pieceCount: v.number(),
    /** Separate groups on the table. 1 means finished. */
    groupsLeft: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_image", ["imageId"]),

  /** Joined pieces that move as one. Starts with one row per piece. */
  puzzleGroups: defineTable({
    puzzleId: v.id("puzzles"),
    pieces: v.array(v.number()),
    /** Offset from where the pieces belong in the finished photo. */
    dx: v.number(),
    dy: v.number(),
    z: v.number(),
    heldBy: v.optional(v.id("profiles")),
    heldUntil: v.optional(v.number()),
  }).index("by_puzzle", ["puzzleId"]),

  /** Where held groups are right now. Separate so a drag doesn't resend the whole table. */
  puzzleDrags: defineTable({
    puzzleId: v.id("puzzles"),
    userId: v.id("profiles"),
    groupId: v.id("puzzleGroups"),
    dx: v.number(),
    dy: v.number(),
  })
    .index("by_puzzle", ["puzzleId"])
    .index("by_puzzle_user", ["puzzleId", "userId"]),

  messages: defineTable({
    roomId: v.id("rooms"),
    authorId: v.id("profiles"),
    body: v.string(),
    mentions: v.array(v.id("profiles")),
    createdAt: v.number(),
  }).index("by_room", ["roomId", "createdAt"]),

  pushTokens: defineTable({
    userId: v.id("profiles"),
    token: v.string(),
    platform: v.union(v.literal("ios"), v.literal("android")),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_token", ["token"]),

  webPushSubscriptions: defineTable({
    userId: v.id("profiles"),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    userAgent: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_endpoint", ["endpoint"]),
});
