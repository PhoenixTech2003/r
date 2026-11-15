# Question generation

File: `convex/deck.ts`.

- The `Question writer` agent (`@convex-dev/agent`) uses DeepSeek (`deepseek-chat`) through `@ai-sdk/deepseek`. Messages aren't saved to agent threads. The agent still needs a user, so the call passes the host's profile id as `userId`.
- When a room is created, `deck.generate` writes the whole deck in one `generateObject` call. Slots are spread evenly across the room's categories and interleaved, so a custom mix alternates categories.
- The prompt includes each category's description and sample question, the 18+ rule when it's on, and up to 80 questions from the host's recent games, to avoid repeats.
- If the API key is missing or the call fails, the room uses the hand-written questions in `convex/fallback.ts` (about 7 per category), and `generation` is set to `fallback`. Each category's set is dealt in a shuffled order, skipping questions from the host's recent games, and only repeats once the whole set is used up.
- Regeneration (after 18+ mode changes) never replaces cards people have already seen.
