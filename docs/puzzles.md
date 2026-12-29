# Jigsaw puzzles

Someone picks a photo, it's cut into pieces, and they put it back together alone or with up to 3 friends.

Functions: `convex/puzzles.ts` and `convex/puzzleHelpers.ts`. Rules: `packages/shared/src/puzzle.ts`. Boards: `components/puzzle/` in each app. Setup screen: `new-puzzle`, available alongside Relationship cards in the New game library.

## Solo and with friends

A puzzle is a room with `game: "puzzle"`, so invites, history and the recap work as they do for decks.

- **Solo** (`solo: true`) starts live straight away. It has no lobby, invites, call, chat or presence, so friends don't see you as in a game. Going back just closes the screen.
- **With friends** uses the normal lobby, call and chat. Anyone can move any piece.
- **Saved as you go.** When the last person leaves a live co-op puzzle they keep their seat, so the room stays open. Unfinished puzzles (`puzzles.unfinished`) are on the setup screen and Home. Solo puzzles are left out of `rooms.current`, so they never hide an invite.
- The room ends when the last pieces join, or when the host (or solo player) ends it.

## Cutting

- The photo isn't split up. The server stores one photo plus `rows`, `cols` and `seed`, and each device cuts the same pieces from them. Changing `pieceOutlines`, `seededRandom` or `TAB` changes the cuts of puzzles already being played.
- The size targets are 12, 24, 48 and 96. After photo selection, `puzzleSizeOptions` labels each target with the actual piece count from `puzzleGrid`. For example, a square photo at the 24 target makes 25 pieces. Both clients send the target to the server.
- Clients shrink photos to 2048 px on the long side and re-encode them, which also drops location data. Photos longer than 2.5:1 are refused.

## Playing

- Setup, invitations and game history use the shared jigsaw illustration. The invite shows the piece count without exposing the photo.
- View photo temporarily fills the board with the reference picture. Tap the picture or Back to puzzle to resume at the same zoom and position. The controls sit below the board so they never cover loose pieces. Zooming all the way out recentres the table.
- In solo play the back arrow saves your place. End puzzle asks for confirmation before closing the game permanently. The recap shows the result, size and duration with actions to start another puzzle or go home.

## Moving pieces

- A position is the offset from where a piece belongs, so pieces that fit have the same offset. `puzzleGroups` has one row per joined group.
- `grab` locks a group, `drag` shares its position about 8 times a second, and `drop` lets go and joins neighbours (`settleGroup`). Solo play only uses `drop`.
- A successful drag uses the release coordinates, including when the last move event missed the end of a fast swipe.
- The server decides what joins. Clients run the same `settleGroup` optimistically, so drops show at once.
- Live positions are in `puzzleDrags`, so a drag doesn't resend every group. A lock lasts 15 seconds without news from its holder; `expireHold` then puts the group down where it was last seen.
- Smaller groups are always drawn and picked above bigger ones, so loose pieces can't get lost under the joined part.

## Photos

- Only people in the room get the photo's URL. Someone who's invited but hasn't joined doesn't.
- Photos are deleted 30 days after the game ends, or sooner if the person who added it chooses to. A photo with an open report is hidden instead of deleted.
- Photos of puzzles that are never ended are kept. So are uploads that never became a puzzle.

## Clients

- Web draws on a plain canvas. Mobile uses `@shopify/react-native-skia`, a native package, so puzzles need a new build and can't ship as an OTA update.
- App versions without puzzles show an empty deck in a puzzle room, and moving it says to update.

## Checks

Run `node --experimental-strip-types --test packages/shared/test/puzzle.test.mjs` for the shared rules.

The Playwright suite in `apps/web/e2e/puzzle.spec.ts` uses a stateful mock backend and real browser canvas gestures. It covers photo validation and upload, solo save and resume, completion, photo deletion, invites and ending a shared puzzle when video is unavailable. From `apps/web`, build with the mock URLs first.

```sh
NEXT_PUBLIC_CONVEX_URL=https://e2e-mock.convex.cloud NEXT_PUBLIC_CONVEX_SITE_URL=https://e2e-mock.convex.site pnpm build
pnpm test:e2e puzzle.spec.ts
```
