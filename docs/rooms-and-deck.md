# Rooms, invites and the deck

Jigsaw rooms share all of this except the deck. See [puzzles.md](puzzles.md).

Functions: `convex/rooms.ts`. Screen: `apps/mobile/src/app/room/[id].tsx`.

## Lifecycle

1. **Create** (`rooms.create`): one category, or a custom mix of two or more (from a saved custom game or picked on the spot). The host picks 1 to 20 questions (default 10) and can switch on 18+ mode if they've opted in. Up to 3 friends are invited. The whole deck is generated in the background straight away.
2. **Lobby** (`status: "lobby"`): the call starts, people join, and the host taps Start. Pending invitees get a "started the game" push.
3. **Live**: only the host moves the deck (`rooms.next`, `rooms.goTo`). The backend rejects moves from anyone else. Cards past `revealedCount` are never sent to clients.
4. **Ended**: after the last card, when the host ends it, or when the last person leaves (except jigsaws, which stay open). Pending invites expire. An ended room's `members` lists everyone who played (with `leftAt`).

- The host's deck moves are optimistic (`useDeckMoves` in `room/[id].tsx`): `rooms.get` also gives the host the `upcoming` card, so a swipe shows it before the server confirms; a refused move is rolled back and the card springs back. `SwipeDeck` animates every card change for everyone: the old card flies off in the direction of travel and the new one rises from the deck.

## History

- History (`app/history.tsx`) opens with totals from `rooms.historyStats` (games, questions, people), then lists games by month in a `SectionList` with their category scene, players and progress. Games load 15 at a time from `rooms.historyPage` (a paginated query) as you scroll. A page can hold fewer games than asked for, since rooms that haven't ended are skipped.
- Tapping a game in History or Home › Recent games opens `room/[id]`, which shows the recap for ended rooms: the score, the questions played and the chat. People can long-press their own messages to delete them.
- Home › Recent games is a sideways row of cards (`components/GameCard.tsx`) from the first page of `rooms.historyPage`, each in its first category's color and scene, with the other players' photos and how far through the deck you got. `rooms.historyPage` returns those players as `people` (public profiles) alongside the older `with` list of names. The unpaged `rooms.history` (latest 30) is only kept for app versions from before paging; delete it once they've updated.
- "Play again with the same people" invites only those still there at the end, at most 3.

## Rules

- Rooms hold 4 people including the host. Members plus pending invites can't exceed 4.
- Invites stay valid until the room ends, as long as there's space. Only friends can be invited, and blocked people can't.
- The host can invite more friends after opening the room (`rooms.invite`): "Invite friends" in the lobby and at the top of the live room, while seats are free. Both open `invite-friends` with a `roomId` param.
- "Invite to a game" on a friend's profile passes an `invite` param through new game, custom mix and game settings, so that friend is already ticked on the invite screen.
- `rooms.get` takes the room id as a string and returns `null` for a malformed id, so broken links show "This game isn't available".
- **Host leaves:** `rooms.leave` hands the deck to the earliest-joined remaining person. If the host just disconnects, the other players call `rooms.claimHost` after 20 seconds. The server checks presence before handing over. The new host gets a push and an in-app message.
- **18+ mode:** only works when everyone in the room has opted in. If someone without it joins, the room switches back to standard, and the unrevealed cards are regenerated.

## Deck UI

- The host swipes left for the next card and right to go back, or uses the Previous and Next buttons. The deck overview lists every card shown so far and takes everyone back to the one tapped.
- On screens shorter than 760 dp the card hides its illustration, and question text shrinks to fit (down to 70%).
- The Agora call lives at the room-screen level (`useAgoraCall`), so moving through cards never interrupts audio or video.
