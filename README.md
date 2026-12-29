# R

R is a gaming platform for couples and groups. Up to four people can play relationship cards or solve a photo puzzle together over video. Jigsaw also supports solo play. The product spec is in `spec.html`, and the screen designs are on the design canvas linked from `docs/design.md`.

## Layout

| Path | What it is |
|---|---|
| `apps/mobile` | Expo (React Native) app for iOS and Android |
| `apps/web` | Next.js web app with a desktop layout and installable PWA for phones and computers |
| `packages/backend` | Convex backend: schema, functions, Better Auth, agent and presence components |
| `packages/shared` | Categories, product rules, theme colors, SVG scenes and icon paths used by all clients |
| `docs/` | How each part works. Updated with every change (see `agent.md`) |

## First-time setup

You need Node 22+, pnpm 11, a Convex account, an Agora project, a DeepSeek API key and an Expo account (for push notifications and builds).

1. Install: `pnpm install`
2. Create your Convex deployment: `pnpm --filter @r/backend dev`. This logs you in, creates the project and writes `packages/backend/.env.local`. (A throwaway local deployment was used to generate types during the build; choose to set up a new project when asked.)
3. Set the backend secrets (`docs/setup.md` lists them all):
   ```sh
   cd packages/backend
   pnpm exec convex env set BETTER_AUTH_SECRET "$(openssl rand -base64 32)"
   pnpm exec convex env set DEEPSEEK_API_KEY ...
   pnpm exec convex env set AGORA_APP_ID ...
   pnpm exec convex env set AGORA_APP_CERTIFICATE ...
   ```
4. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill in the two Convex URLs from `packages/backend/.env.local`.
5. Link the app to Expo for push notifications: `cd apps/mobile && pnpm dlx eas-cli@latest init` (writes the project id into `app.json`).
6. Build a development client. Agora video and push notifications don't run in Expo Go: `cd apps/mobile && pnpm ios` or `pnpm android`.

## Checks

```sh
pnpm typecheck
pnpm lint
```
