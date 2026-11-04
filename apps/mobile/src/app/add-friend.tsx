import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, Share, TextInput, View } from "react-native";
import { FriendRow } from "@/components/FriendRow";
import { SkeletonRows } from "@/components/Skeleton";
import { Icon } from "@/components/Icon";
import { Button, Screen, Text, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useColors } from "@/theme/ThemeProvider";

export default function AddFriend() {
  const c = useColors();
  const [q, setQ] = useState("");
  const me = useQuery(api.profiles.me);
  const results = useQuery(api.profiles.search, { q });
  const friends = useQuery(api.friends.list);
  const outgoing = useQuery(api.friends.outgoingIds);
  const send = useMutation(api.friends.send);
  const friendIds = new Set((friends ?? []).map((f) => f._id));
  const requested = new Set(outgoing ?? []);

  return (
    <Screen>
      <TopBar title="Add a friend" onBack={() => router.back()} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 50, borderRadius: 25, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.text, paddingHorizontal: 16 }}>
        <Icon name="search" size={20} color={c.text} />
        <TextInput
          autoFocus
          accessibilityLabel="Search by username"
          placeholder="Search by username"
          placeholderTextColor={c.textSoft}
          autoCapitalize="none"
          value={q}
          onChangeText={setQ}
          style={{ flex: 1, color: c.text, fontFamily: "Figtree_400Regular", fontSize: 16 }}
        />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled">
        {q.trim().length >= 2 && results === undefined ? <SkeletonRows count={2} /> : null}
        {q.trim().length >= 2 && results?.length === 0 ? <Text soft>No one with that username.</Text> : null}
        {(results ?? []).map((p) => (
          <FriendRow
            key={p._id}
            id={p._id}
            name={p.name}
            subtitle={`@${p.username}`}
            avatarUrl={p.avatarUrl}
            onPress={() => router.push({ pathname: "/friend/[id]", params: { id: p._id } })}
            right={
              friendIds.has(p._id) ? (
                <Text variant="smallStrong" soft>Friends</Text>
              ) : requested.has(p._id) ? (
                <Text variant="smallStrong" soft>Requested</Text>
              ) : (
                <Button small title="Add" onPress={() => send({ userId: p._id }).catch((e) => Alert.alert("Couldn't send request", errorMessage(e)))} />
              )
            }
          />
        ))}
      </ScrollView>
      <View style={{ backgroundColor: c.surface, borderRadius: 24, padding: 20, gap: 12, marginBottom: 8 }}>
        <Text variant="heading">Not on R yet?</Text>
        <Text soft>Send them your username so they can add you once they’ve signed up.</Text>
        <Button
          title="Share my username"
          icon="share"
          onPress={() => Share.share({ message: `Play R with me! Add me as a friend: @${me?.username ?? ""}` })}
        />
      </View>
    </Screen>
  );
}
