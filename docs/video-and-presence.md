# Video calls and presence

## Agora

- `convex/agora.ts` (Node action) signs a 2-hour publisher token for the room's channel. It checks the caller is an active member first.
- Each profile gets a stable Agora uid from `agoraUid()` in `packages/shared`, so the app can match video streams to people.
- `apps/mobile/src/hooks/useAgoraCall.ts` joins the channel, tracks remote users, who's talking (volume indication) and camera-off state, and renews the token before it expires. Controls: mute, camera on or off, flip camera, leave.
- Camera and microphone permission text is in `app.json`. iOS keeps audio running in the background (`UIBackgroundModes: audio`).

## Presence

- `@convex-dev/presence`. `convex/presence.ts` wraps the heartbeat with auth checks.
- Everyone signed in heartbeats the `app` room (in `SignedInServices`). That powers "online" on the friends list and the "friend came online" push (at most one every 30 minutes per person).
- Each game room is its own presence room. It powers the @mention picker, pushes for people tagged while away, and detecting a host who has disconnected.
