export const CATEGORY_IDS = [
  "fun",
  "memories",
  "know",
  "love",
  "dreams",
  "values",
  "communication",
  "romance",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

/** How personal a category's questions get: 1 light, 2 warm, 3 deep. */
export type Depth = 1 | 2 | 3;

export type Category = {
  id: CategoryId;
  name: string;
  description: string;
  short: string;
  sample: string;
  color: string;
  /** Text color that reads on `color`. */
  ink: string;
  depth: Depth;
};

export const CATEGORIES: Record<CategoryId, Category> = {
  fun: {
    id: "fun",
    name: "Fun & Random",
    description: "Playful, imaginative questions that spark laughter and easy conversation.",
    short: "Playful questions that get you laughing.",
    sample: "If we had to enter a competition together, what would we have the best chance of winning?",
    color: "#F2C46D",
    ink: "#4A1024",
    depth: 1,
  },
  memories: {
    id: "memories",
    name: "Our Memories",
    description: "Questions about shared experiences, first impressions, and meaningful moments.",
    short: "Shared moments and first impressions.",
    sample: "What's a small moment we've shared that you wish you could experience again?",
    color: "#B7A3DD",
    ink: "#4A1024",
    depth: 2,
  },
  know: {
    id: "know",
    name: "Getting to Know You",
    description: "Questions that uncover everyday preferences, personality, habits, and interests.",
    short: "Habits, likes and little quirks.",
    sample: "What's something you enjoy that you wish people asked you about more often?",
    color: "#A9C7A4",
    ink: "#4A1024",
    depth: 1,
  },
  love: {
    id: "love",
    name: "Love & Appreciation",
    description: "Questions about feeling loved, expressing affection, and appreciating each other.",
    short: "Feeling loved and appreciated.",
    sample: "What's something I do that makes you feel appreciated, even if I don't realise it?",
    color: "#E8707F",
    ink: "#4A1024",
    depth: 2,
  },
  dreams: {
    id: "dreams",
    name: "Dreams & the Future",
    description: "Questions about personal ambitions, shared hopes, and experiences to look forward to.",
    short: "Hopes and plans for what's ahead.",
    sample: "What's something you'd love us to experience together that we haven't talked about yet?",
    color: "#8FA8D8",
    ink: "#4A1024",
    depth: 2,
  },
  values: {
    id: "values",
    name: "Values & Beliefs",
    description: "Questions about personal principles, faith, family traditions, and what matters most.",
    short: "Faith, family and what matters most.",
    sample: "What's a lesson from your upbringing that still influences how you live today?",
    color: "#D9B99B",
    ink: "#4A1024",
    depth: 3,
  },
  communication: {
    id: "communication",
    name: "Communication & Support",
    description: "Questions about emotional needs, navigating disagreements, and supporting each other.",
    short: "Needs, disagreements and showing up.",
    sample: "After a difficult day, how would you like me to show up for you?",
    color: "#8CC5C0",
    ink: "#4A1024",
    depth: 3,
  },
  romance: {
    id: "romance",
    name: "Romance & Intimacy",
    description:
      "Questions about attraction, romantic gestures, comfort, boundaries, and emotional or physical closeness.",
    short: "Attraction, affection and closeness.",
    sample: "What kind of affection helps you feel closest to me?",
    color: "#7A1734",
    ink: "#F6DDE2",
    depth: 3,
  },
};

export const CATEGORY_LIST: Category[] = CATEGORY_IDS.map((id) => CATEGORIES[id]);

export const DEPTH_LABEL: Record<Depth, string> = { 1: "Light", 2: "Warm", 3: "Deep" };
