import { useMutation } from "convex/react";
import { useState } from "react";
import { Alert, View } from "react-native";
import { api, type Id } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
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
      Alert.alert(accept ? "Couldn't accept" : "Couldn't decline", errorMessage(e));
      setBusy(null);
    }
  };
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      <Button small title="Accept" loading={busy === "accept"} disabled={busy !== null} onPress={() => answer(true)} />
      <Button small kind="secondary" title="Decline" loading={busy === "decline"} disabled={busy !== null} onPress={() => answer(false)} />
    </View>
  );
}
