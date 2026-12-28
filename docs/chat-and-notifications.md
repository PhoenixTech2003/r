# Chat and notifications

## Room chat

- `convex/messages.ts`. Messages are kept with the room. People can delete their own messages (long press), and the host can clear the room's chat (`messages.clear`).
- The chat button's unread badge counts other people's messages newer than when you last closed chat, so deleted messages don't throw it off.
- Accept and Decline on friend requests (`components/RequestActions.tsx`) lock while the answer is sent, so double taps can't fail.
- Typing `@` in `ChatSheet` lists the people in the room. Mentions are saved as profile ids, so they're highlighted and can trigger a push.

## Push notifications

- `convex/notify.ts` sends through both the **Expo Push API** (mobile tokens in `pushTokens`) and **Web Push (VAPID)** (`convex/webPush.ts`, browser subscriptions in `webPushSubscriptions`) in parallel. Expired web subscriptions (`404`/`410`) are automatically pruned.
- Events: friend request received, friend request accepted, room invite, game started (to pending invitees), @mention while away from the room, you're now the host, and friend came online (only to people who turned it on in settings).
- The web-only test action verifies the endpoint belongs to the signed-in profile, then sends a fixed message with a 60-second expiry. Web Push accepts HTTPS endpoints from Google, Mozilla, Apple and Microsoft.
- Each push carries a `data.type`. Mobile `SignedInServices` and the web Service Worker (`apps/web/public/sw.js`) open the matching screen when the notification is tapped.
