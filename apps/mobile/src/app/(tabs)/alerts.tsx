import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { FriendRow } from "@/components/FriendRow";
import { Button, EmptyState, Screen, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";

export default function Alerts() {
  const c = useColors();
  const invites = useQuery(api.rooms.myInvites);
  const requests = useQuery(api.friends.incoming);
  const respond = useMutation(api.friends.respond);
  const decline = useMutation(api.rooms.decline);
  const empty = invites?.length === 0 && requests?.length === 0;

  return (
    <Screen edges={["top"]} style={{ paddingHorizontal: 0 }}>
      <ScrollView contentContainerStyle={{ gap: 20, paddingHorizontal: 20, paddingBottom: 24 }}>
        <Text variant="title">Alerts</Text>
        {empty ? <EmptyState title="You're all caught up" body="Game invites and friend requests show up here." /> : null}
        {invites && invites.length > 0 ? (
          <View style={{ gap: 10 }}>
            <Text variant="bodyStrong">Game invites</Text>
            {invites.map((inv) => (
              <View key={inv.inviteId} style={{ backgroundColor: c.highlight, borderRadius: 20, padding: 16, gap: 12 }}>
                <Text color="#4A1024">
                  <Text variant="bodyStrong" color="#4A1024">{inv.fromName}</Text> invited you to {inv.title}.{" "}
                  {inv.status === "live" ? "The game is live." : "They're in the lobby."} {inv.memberCount} of 4 spots taken.
                </Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Button small title="Open" onPress={() => router.push({ pathname: "/room/[id]", params: { id: inv.roomId } })} />
                  <Button small kind="secondary" title="Decline" onPress={() => decline({ inviteId: inv.inviteId })} />
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {requests && requests.length > 0 ? (
          <View style={{ gap: 4 }}>
            <Text variant="bodyStrong">Friend requests</Text>
            {requests.map((r) => (
              <FriendRow
                key={r.friendshipId}
                id={r._id}
                name={r.name}
                subtitle={`@${r.username}`}
                avatarUrl={r.avatarUrl}
                right={
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <Button small title="Accept" onPress={() => respond({ friendshipId: r.friendshipId, accept: true })} />
                    <Button small kind="secondary" title="Decline" onPress={() => respond({ friendshipId: r.friendshipId, accept: false })} />
                  </View>
                }
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
