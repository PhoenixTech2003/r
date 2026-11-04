# Rooms, invites and the deck

Functions: `convex/rooms.ts`. Screen: `apps/mobile/src/app/room/[id].tsx`.

## Lifecycle

1. **Create** (`rooms.create`): one category, or a custom mix of two or more (from a saved custom game or picked on the spot). The host picks 1 to 20 questions (default 10) and can switch on 18+ mode if they've opted in. Up to 3 friends are invited. The whole deck is generated in the background straight away.
2. **Lobby** (`status: "lobby"`): the call starts, people join, and the host taps Start. Pending invitees get a "started the game" push.
3. **Live**: only the host moves the deck (`rooms.next`, `rooms.goTo`). The backend rejects moves from anyone else. Cards past `revealedCount` are never sent to clients.
4. **Ended**: after the last card, when the host ends it, or when the last person leaves. Pending invites expire.

## Rules

- Rooms hold 4 people including the host. Members plus pending invites can't exceed 4.
- Invites stay valid until the room ends, as long as there's space. Only friends can be invited, and blocked people can't.
- **Host leaves:** `rooms.leave` hands the deck to the earliest-joined remaining person. If the host just disconnects, the other players call `rooms.claimHost` after 20 seconds. The server checks presence before handing over. The new host gets a push and an in-app message.
- **18+ mode:** only works when everyone in the room has opted in. If someone without it joins, the room switches back to standard, and the unrevealed cards are regenerated.

## Deck UI

- The host swipes left for the next card and right to go back, or uses the Previous and Next buttons. The deck overview lists every card shown so far and takes everyone back to the one tapped.
- The Agora call lives at the room-screen level (`useAgoraCall`), so moving through cards never interrupts audio or video.
