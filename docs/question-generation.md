# Question generation

File: `convex/deck.ts`.

- The `Question writer` agent (`@convex-dev/agent`) uses DeepSeek (`deepseek-chat`) through `@ai-sdk/deepseek`. Messages aren't saved to agent threads.
- When a room is created, `deck.generate` writes the whole deck in one `generateObject` call. Slots are spread evenly across the room's categories and interleaved, so a custom mix alternates categories.
- The prompt includes each category's description and sample question, the 18+ rule when it's on, and up to 80 questions from the host's recent games, to avoid repeats.
- If the API key is missing or the call fails, the room uses the hand-written questions in `convex/fallback.ts` (8 per category), and `generation` is set to `fallback`.
- Regeneration (after 18+ mode changes) never replaces cards people have already seen.
