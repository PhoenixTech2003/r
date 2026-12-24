"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api, type Id } from "@/lib/api";
import { showError } from "./Dialog";
import { Button } from "./ui";

/** Accept / Decline for an incoming friend request. Both lock while one is being sent. */
export function RequestActions({ friendshipId }: { friendshipId: Id<"friendships"> }) {
  const respond = useMutation(api.friends.respond);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);

  const answer = async (accept: boolean) => {
    if (busy) return;
    setBusy(accept ? "accept" : "decline");
    try {
      await respond({ friendshipId, accept });
    } catch (e) {
      showError(accept ? "Couldn't accept" : "Couldn't decline", e);
      setBusy(null);
    }
  };

  return (
    <div className="flex shrink-0 gap-1.5">
      <Button
        small
        title="Accept"
        loading={busy === "accept"}
        disabled={busy !== null}
        onPress={() => void answer(true)}
      />
      <Button
        small
        kind="secondary"
        title="Decline"
        loading={busy === "decline"}
        disabled={busy !== null}
        onPress={() => void answer(false)}
      />
    </div>
  );
}
