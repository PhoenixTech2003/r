import { useQuery } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, TextInput, View } from "react-native";
import { FriendRow } from "@/components/FriendRow";
import { Icon } from "@/components/Icon";
import { RequestActions } from "@/components/RequestActions";
import { SkeletonRows } from "@/components/Skeleton";
import { EmptyState, IconButton, Screen, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";

export default function Friends() {
  const c = useColors();
  const friends = useQuery(api.friends.list);
  const requests = useQuery(api.friends.incoming);
  const [filter, setFilter] = useState("");
  const shown = (friends ?? []).filter(
    (f) => !filter || f.name.toLowerCase().includes(filter.toLowerCase()) || f.username.includes(filter.toLowerCase()),
  );

  return (
    <Screen edges={["top"]} style={{ paddingHorizontal: 0 }}>
      <FlatList
        data={shown}
        keyExtractor={(f) => f._id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 20 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text variant="title">Friends</Text>
              <IconButton name="plus" label="Add a friend" onPress={() => router.push("/add-friend")} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 50, borderRadius: 25, backgroundColor: c.surface, paddingHorizontal: 16 }}>
              <Icon name="search" size={20} color={c.textSoft} />
              <TextInput
                accessibilityLabel="Search friends"
                placeholder="Search friends"
                placeholderTextColor={c.textSoft}
                value={filter}
                onChangeText={setFilter}
                style={{ flex: 1, color: c.text, fontFamily: "Figtree_400Regular", fontSize: 16 }}
              />
            </View>

            {requests && requests.length > 0 ? (
              <View style={{ gap: 10 }}>
                <Text variant="bodyStrong">Friend requests</Text>
                {requests.map((r) => (
                  <View key={r.friendshipId} style={{ backgroundColor: c.card, borderRadius: 18, paddingHorizontal: 12 }}>
                    <FriendRow
                      id={r._id}
                      name={r.name}
                      subtitle={`@${r.username}`}
                      avatarUrl={r.avatarUrl}
                      right={<RequestActions friendshipId={r.friendshipId} />}
                    />
                  </View>
                ))}
              </View>
            ) : null}

            <View>
              <Text variant="bodyStrong" style={{ marginBottom: 4 }}>
                Your friends
              </Text>
              {friends === undefined ? <SkeletonRows count={5} /> : null}
              {friends?.length === 0 ? (
                <EmptyState
                  scene="quiet"
                  title="No friends yet"
                  body="Find people by username, or send them a link to join."
                  cta={{ label: "Add a friend", onPress: () => router.push("/add-friend") }}
                />
              ) : null}
            </View>
          </View>
        }
        renderItem={({ item: f }) => (
          <FriendRow
            id={f._id}
            name={f.name}
            avatarUrl={f.avatarUrl}
            subtitle={`@${f.username}, ${f.inGame ? "in a game" : f.online ? "online" : "offline"}`}
            dot={f.inGame ? c.accent : f.online ? c.presence : null}
            onPress={() => router.push({ pathname: "/friend/[id]", params: { id: f._id } })}
          />
        )}
      />
    </Screen>
  );
}
