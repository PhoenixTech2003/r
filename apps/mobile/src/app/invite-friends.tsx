import { MAX_ROOM_MEMBERS } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { Icon } from "@/components/Icon";
import { Avatar, Button, EmptyState, Screen, Text, TopBar } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { parseCategories, parseCount, type GameParams } from "@/lib/gameParams";
import { useColors } from "@/theme/ThemeProvider";

export default function InviteFriends() {
  const c = useColors();
  const params = useLocalSearchParams<GameParams>();
  const friends = useQuery(api.friends.list);
  const create = useMutation(api.rooms.create);
  const [picked, setPicked] = useState<Id<"profiles">[]>([]);
  const [busy, setBusy] = useState(false);
  const spots = MAX_ROOM_MEMBERS - 1;

  const toggle = (id: Id<"profiles">) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= spots ? p : [...p, id]));

  const open = async () => {
    setBusy(true);
    try {
      const roomId = await create({
        mode: params.mode === "custom" ? "custom" : "standard",
        categories: parseCategories(params.categories),
        customGameId: params.customGameId ? (params.customGameId as Id<"customGames">) : undefined,
        questionLimit: parseCount(params.count),
        adultMode: params.adult === "1",
        inviteeIds: picked,
      });
      router.dismissAll();
      router.replace({ pathname: "/room/[id]", params: { id: roomId } });
    } catch (e) {
      Alert.alert("Couldn't open the room", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Invite friends" onBack={() => router.back()} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text variant="title">Who’s playing?</Text>
        <Text variant="bodyStrong" style={{ fontVariant: ["tabular-nums"] }}>
          {picked.length + 1} of {MAX_ROOM_MEMBERS}
        </Text>
      </View>
      <Text soft>Rooms hold up to {MAX_ROOM_MEMBERS} people, including you. Invites stay open until the game ends.</Text>
      <ScrollView>
        {friends?.length === 0 ? (
          <EmptyState title="No friends to invite yet" body="You can still open the room and invite people later." />
        ) : null}
        {(friends ?? []).map((f) => {
          const on = picked.includes(f._id);
          const full = !on && picked.length >= spots;
          return (
            <Pressable
              key={f._id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: f.inGame || full }}
              disabled={f.inGame || full}
              onPress={() => toggle(f._id)}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.rule, opacity: f.inGame || full ? 0.5 : 1 }}
            >
              <Avatar id={f._id} name={f.name} url={f.avatarUrl} size={46} dot={f.inGame ? c.accent : f.online ? c.presence : null} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{f.name}</Text>
                <Text variant="small" soft>
                  {f.inGame ? "In another game" : f.online ? "Online" : "Offline. They'll get a notification."}
                </Text>
              </View>
              <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: c.text, backgroundColor: on ? c.text : "transparent", alignItems: "center", justifyContent: "center" }}>
                {on ? <Icon name="check" size={16} color={c.bg} strokeWidth={3} /> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ paddingBottom: 8 }}>
        <Button
          title={picked.length ? `Invite ${picked.length} and open the room` : "Open the room"}
          loading={busy}
          onPress={open}
        />
      </View>
    </Screen>
  );
}
