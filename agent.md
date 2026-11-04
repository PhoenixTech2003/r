# Rules for coding agents

- **Docs rule:** for every change, update the relevant file in `docs/` (or create one). Docs must stay in sync with the code.
- Package manager is pnpm. Never use npm or yarn. In `apps/mobile`, add Expo packages with `pnpm expo install <pkg>` so versions match the SDK.
- Check work with `pnpm typecheck` and `pnpm lint` from the repo root. Don't start dev servers or run builds unless asked.
- Shared rules (room size, question limits, categories, colors) live in `packages/shared`. Don't duplicate them.
- Every Convex function checks the signed-in profile and room membership through the helpers in `packages/backend/convex/lib.ts`.
- `apps/mobile/AGENTS.md` has Expo-specific guidance. Read it before touching the app.
