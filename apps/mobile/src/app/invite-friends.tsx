import { MAX_ROOM_MEMBERS } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Icon } from "@/components/Icon";
import { Avatar, Button, EmptyState, Screen, Text, TopBar } from "@/components/ui";
import { SkeletonRows } from "@/components/Skeleton";
import { api, type Id } from "@/lib/api";
import { parseCategories, parseCount, type GameParams } from "@/lib/gameParams";
import { useColors } from "@/theme/ThemeProvider";
import { showError } from "@/components/Dialog";

export default function InviteFriends() {
  const c = useColors();
  // Two uses: picking people for a new room, or (with roomId) adding people to an open one.
  const params = useLocalSearchParams<GameParams & { roomId?: string }>();
  const friends = useQuery(api.friends.list);
  const room = useQuery(api.rooms.get, params.roomId ? { roomId: params.roomId } : "skip");
  const create = useMutation(api.rooms.create);
  const createPuzzle = useMutation(api.puzzles.create);
  const inviteMore = useMutation(api.rooms.invite);
  const [picked, setPicked] = useState<Id<"profiles">[]>(params.invite ? [params.invite as Id<"profiles">] : []);
  const [busy, setBusy] = useState(false);
  const inRoom = new Set<string>([...(room?.members ?? []), ...(room?.pendingInvites ?? [])].map((p) => p._id));
  const taken = params.roomId ? Math.max(1, inRoom.size) : 1;
  const spots = MAX_ROOM_MEMBERS - taken;
  const choices = (friends ?? []).filter((f) => !inRoom.has(f._id));

  const toggle = (id: Id<"profiles">) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= spots ? p : [...p, id]));

  const open = async () => {
    setBusy(true);
    if (params.roomId) {
      try {
        await inviteMore({ roomId: params.roomId as Id<"rooms">, userIds: picked });
        router.back();
      } catch (e) {
        showError("Couldn't send invites", e);
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const roomId = params.puzzle
        ? await createPuzzle({
            imageId: params.puzzle as Id<"_storage">,
            width: Number(params.width),
            height: Number(params.height),
            pieces: Number(params.pieces),
            solo: false,
            inviteeIds: picked,
          })
        : await create({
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
      showError("Couldn't open the room", e);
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
          {picked.length + taken} of {MAX_ROOM_MEMBERS}
        </Text>
      </View>
      <Text soft>Rooms hold up to {MAX_ROOM_MEMBERS} people, including you. Invites stay open until the game ends.</Text>
      <ScrollView>
        {friends === undefined ? <SkeletonRows count={4} /> : null}
        {friends !== undefined && choices.length === 0 ? (
          <EmptyState
            title={params.roomId ? "Everyone’s already invited" : "No friends to invite yet"}
            body={params.roomId ? "Add more friends to invite them here." : "You can still open the room and invite people later."}
          />
        ) : null}
        {choices.map((f) => {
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
          title={
            params.roomId
              ? `Send ${picked.length === 1 ? "invite" : "invites"}`
              : picked.length
                ? `Invite ${picked.length} and open the room`
                : "Open the room"
          }
          disabled={!!params.roomId && picked.length === 0}
          loading={busy}
          onPress={open}
        />
      </View>
    </Screen>
  );
}
