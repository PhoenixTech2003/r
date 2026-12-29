# Video calls and presence

## Agora

- `convex/agora.ts` (Node action) signs a 2-hour publisher token for the room's channel. It checks the caller is an active member first.
- Each profile gets a stable Agora uid from `agoraUid()` in `packages/shared`, so the app can match video streams to people.
- `apps/mobile/src/hooks/useAgoraCall.ts` (via `react-native-agora`) and `apps/web/src/hooks/useAgoraCall.ts` (via `agora-rtc-sdk-ng`) join the channel, track remote users, who's talking (volume indication) and camera-off state, and renew the token before it expires. Controls: mute, camera on or off, flip camera, leave.
- On web (`apps/web/src/hooks/useAgoraCall.ts` and `apps/web/src/lib/callSession.ts`):
  - Syncs the browser `MediaSession` API (`metadata`, `playbackState`, `setMicrophoneActive`, `setCameraActive`, and `togglemicrophone` / `togglecamera` handlers where supported) so Android Chrome and desktop browsers recognize an active call and expose OS media controls.
  - Uses `setEnabled` for the local camera track (releasing camera hardware when toggled off) and automatically pauses local video on mobile/touch devices when backgrounded (`visibilitychange` → `hidden`), helping Android Chrome keep audio alive and avoiding frozen frames for other players.
  - Handles browser autoplay and iOS `audio-context-state-changed` interruptions (`AgoraRTC.resumeAudioContext()` + replaying stalled remote audio tracks), `track-ended` re-acquisition, and automatic full rejoin (preserving mute/camera preferences) when returning from background (`visibilitychange`, `pageshow`, `online`) after a disconnect.
  - Run `node --experimental-strip-types --test apps/web/test/callSession.test.mjs` to check `MediaSession` sync, background camera pause/resume, and foreground recovery.
- If camera or microphone access is refused, the lobby and live room show the reason with Try again (and Open settings when Android won't ask again). Connection failures show a short retry message without server details. Live puzzles hide the media buttons on failure and free up the video area on phones so people can still play and chat. In other rooms the mic and camera buttons show as off and retry the call when tapped.
- Camera and microphone permission text is in `app.json`. The `expo-image-picker` plugin must keep a `microphonePermission` string: setting it to `false` strips `RECORD_AUDIO` from the Android manifest. iOS keeps audio running in the background (`UIBackgroundModes: audio`).

### Speaker rings

Both clients check audio activity every 120 ms. The web client samples each current Agora audio track with `getVolumeLevel()`. The native client processes Agora's separate local and remote volume reports. Both use `packages/shared/src/speakers.ts` to light each tile on its first speech sample and keep it lit for 240 ms after the last one. A pause between syllables or another person speaking leaves the other rings alone. Muting or leaving hides that person's ring immediately.

Run `node --experimental-strip-types --test packages/shared/test/speakers.test.mjs` to check simultaneous speakers, independent expiry and call cleanup.

## Presence

- `@convex-dev/presence`. `convex/presence.ts` wraps the heartbeat with auth checks. A heartbeat that arrives after someone left a room is answered and immediately disconnected, so it never errors or shows them as there.
- Everyone signed in heartbeats the `app` room (in `SignedInServices`). That powers "online" on the friends list and the "friend came online" push (at most one every 30 minutes per person).
- Each game room is its own presence room. It powers the @mention picker, pushes for people tagged while away, and detecting a host who has disconnected.
