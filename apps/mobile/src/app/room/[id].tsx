import { usePresence } from "@convex-dev/presence/react-native";
import { CATEGORIES, darkTheme, palette } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { QuestionCard } from "@/components/category";
import { ChatSheet } from "@/components/room/ChatSheet";
import { DeckOverview } from "@/components/room/DeckOverview";
import { SwipeDeck } from "@/components/room/SwipeDeck";
import { VideoTiles } from "@/components/room/VideoTiles";
import { Skeleton, SkeletonMessages } from "@/components/Skeleton";
import { Avatar, Button, IconButton, Text } from "@/components/ui";
import { useAgoraCall, type CallState } from "@/hooks/useAgoraCall";
import { api, type Id } from "@/lib/api";
import { plural } from "@/lib/plural";
import { RoomTheme } from "@/theme/ThemeProvider";
import { showDialog, showError } from "@/components/Dialog";

type Room = NonNullable<FunctionReturnType<typeof api.rooms.get>>;
const c = darkTheme;
const HOST_GONE_MS = 20_000;

export default function RoomRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const room = useQuery(api.rooms.get, { roomId: id });
  return (
    <RoomTheme>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        {room === undefined ? (
          <RoomSkeleton />
        ) : room === null ? (
          <Gone />
        ) : room.status === "ended" ? (
          <GameOver room={room} />
        ) : !room.me.isMember ? (
          <JoinPrompt room={room} />
        ) : (
          <InRoom room={room} />
        )}
      </SafeAreaView>
    </RoomTheme>
  );
}

function RoomSkeleton() {
  return (
    <View style={{ flex: 1, padding: 20, gap: 16 }} accessibilityLabel="Loading game" accessible>
      <Skeleton width="40%" height={16} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Skeleton width="48%" height={150} radius={22} />
        <Skeleton width="48%" height={150} radius={22} />
      </View>
      <Skeleton height={260} radius={28} />
      <Skeleton height={44} radius={22} />
    </View>
  );
}

function Gone() {
  return (
    <View style={{ flex: 1, padding: 20, gap: 16, justifyContent: "center" }}>
      <Text variant="title">This game isn’t available</Text>
      <Text soft>It may have ended, or the invite was cancelled.</Text>
      <Button title="Back to home" onPress={() => router.replace("/")} />
    </View>
  );
}

function JoinPrompt({ room }: { room: Room }) {
  const join = useMutation(api.rooms.join);
  const decline = useMutation(api.rooms.decline);
  const [busy, setBusy] = useState(false);
  const first = room.categories[0] ?? "fun";
  const spotsLeft = 4 - room.members.length;
  if (room.status === "ended") return <Gone />;
  return (
    <View style={{ flex: 1, padding: 20, gap: 18 }}>
      <View style={{ gap: 6, marginTop: 12 }}>
        <Text soft>{room.host?.name ?? "Someone"} is hosting</Text>
        <Text variant="title">Join {room.title}?</Text>
      </View>
      <QuestionCard
        category={first}
        text={room.mode === "custom" ? `A mix of ${room.categories.map((k) => CATEGORIES[k].name).join(", ")}.` : CATEGORIES[first].description}
        counter={plural(room.questionLimit, "question")}
        sceneHeight={96}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flexDirection: "row" }}>
          {room.members.map((m, i) => (
            <View key={m._id} style={{ marginLeft: i ? -10 : 0 }}>
              <Avatar id={m._id} name={m.name} url={m.avatarUrl} size={40} />
            </View>
          ))}
        </View>
        <Text style={{ flex: 1 }}>
          {room.members.map((m) => m.name).join(" and ")} {room.members.length === 1 ? "is" : "are"} in. {spotsLeft}{" "}
          {spotsLeft === 1 ? "spot" : "spots"} left.
        </Text>
      </View>
      {room.adultMode && !room.me.adultModeOptIn ? (
        <Text soft variant="small">
          This game is in 18+ mode. If you join, it switches back to standard questions.
        </Text>
      ) : null}
      <View style={{ marginTop: "auto", gap: 12 }}>
        <Button
          title="Join game"
          loading={busy}
          disabled={spotsLeft <= 0}
          onPress={async () => {
            setBusy(true);
            try {
              await join({ roomId: room._id });
            } catch (e) {
              showError("Couldn't join", e);
            } finally {
              setBusy(false);
            }
          }}
        />
        <Button
          title="Decline"
          kind="outline"
          onPress={async () => {
            if (room.me.inviteId) await decline({ inviteId: room.me.inviteId });
            router.replace("/");
          }}
        />
      </View>
    </View>
  );
}

function useHostWatch(room: Room, presenceState: { userId: string; online: boolean; lastDisconnected: number }[] | undefined) {
  const claimHost = useMutation(api.rooms.claimHost);
  const hostId = room.host?._id;
  const hostState = presenceState?.find((p) => p.userId === hostId);
  const hostOnline = hostState?.online ?? true;
  useEffect(() => {
    if (room.me.isHost || hostOnline || !presenceState) return;
    const wait = Math.max(0, HOST_GONE_MS - (Date.now() - (hostState?.lastDisconnected ?? 0))) + 1000;
    const t = setTimeout(() => claimHost({ roomId: room._id }).catch(() => {}), wait);
    return () => clearTimeout(t);
  }, [room.me.isHost, room._id, hostOnline, hostState?.lastDisconnected, presenceState, claimHost]);

  // Tell the person who just became host.
  const previousHost = useRef<{ id: string; name: string } | null>(null);
  const [handedOverFrom, setHandedOverFrom] = useState<string | null>(null);
  useEffect(() => {
    const prev = previousHost.current;
    if (prev && hostId && prev.id !== hostId && hostId === room.me._id) setHandedOverFrom(prev.name);
    if (room.host) previousHost.current = { id: room.host._id, name: room.host.name };
  }, [hostId, room.host, room.me._id]);
  return { handedOverFrom, dismiss: () => setHandedOverFrom(null) };
}

function InRoom({ room }: { room: Room }) {
  const presenceState = usePresence(api.presence, room._id, room.me._id);
  const call = useAgoraCall(room._id, true);
  const handoff = useHostWatch(room, presenceState);
  const onlineIds = useMemo(
    () => new Set((presenceState ?? []).filter((p) => p.online).map((p) => p.userId)),
    [presenceState],
  );
  return room.status === "lobby" ? (
    <Lobby room={room} call={call} />
  ) : (
    <>
      <Live room={room} call={call} onlineIds={onlineIds} />
      <Modal visible={handoff.handedOverFrom !== null} transparent animationType="fade" onRequestClose={handoff.dismiss}>
        <View style={{ flex: 1, backgroundColor: "rgba(30,13,22,0.6)", justifyContent: "center", padding: 20 }}>
          <View accessibilityViewIsModal style={{ backgroundColor: palette.candle, borderRadius: 28, padding: 24, gap: 12 }}>
            <Text variant="title" color={palette.oxblood}>
              You’re now the host
            </Text>
            <Text color={palette.oxblood}>
              {handoff.handedOverFrom} left the game, so the deck is yours. Swipe to the next question when everyone has talked it through.
            </Text>
            <Button title="Got it" onPress={handoff.dismiss} style={{ backgroundColor: palette.oxblood }} />
          </View>
        </View>
      </Modal>
    </>
  );
}

function leaveOrEnd(room: Room, leave: () => Promise<unknown>, end: () => Promise<unknown>) {
  const goHome = () => router.replace("/");
  if (room.me.isHost) {
    showDialog("Leave the game?", "End it for everyone, or leave and hand the deck to the next person.", [
      { label: "Cancel", kind: "cancel" },
      { label: "Leave", onPress: () => leave().then(goHome) },
      { label: "End for everyone", kind: "destructive", onPress: () => end() },
    ]);
  } else {
    showDialog("Leave the game?", "You can rejoin while the game is still going.", [
      { label: "Cancel", kind: "cancel" },
      { label: "Leave", kind: "destructive", onPress: () => leave().then(goHome) },
    ]);
  }
}

function seatsFree(room: Room) {
  return room.members.length + room.pendingInvites.length < 4;
}

function openInvite(room: Room) {
  router.push({ pathname: "/invite-friends", params: { roomId: room._id, mode: room.mode, categories: room.categories.join(",") } });
}

/** Shown in the room when the call can't connect, with a way to fix it. */
function CallProblem({ call }: { call: CallState }) {
  if (!call.error) return null;
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: 18, padding: 14, gap: 10 }}>
      <Text variant="small">{call.error}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button small title="Try again" onPress={call.retry} />
        {call.blocked ? <Button small kind="outline" title="Open settings" onPress={() => Linking.openSettings()} /> : null}
      </View>
    </View>
  );
}

/** Mic, camera and flip. A muted mic or camera is shown in the night's accent. */
function MicCamButtons({ call }: { call: CallState }) {
  return (
    <>
      <IconButton
        name={call.micOn ? "mic" : "micOff"}
        label={call.micOn ? "Mute microphone" : "Unmute microphone"}
        size={52}
        bg={call.micOn ? undefined : c.text}
        color={call.micOn ? undefined : c.bg}
        onPress={call.toggleMic}
      />
      <IconButton
        name={call.camOn ? "cam" : "camOff"}
        label={call.camOn ? "Turn camera off" : "Turn camera on"}
        size={52}
        bg={call.camOn ? undefined : c.text}
        color={call.camOn ? undefined : c.bg}
        onPress={call.toggleCam}
      />
      <IconButton name="flip" label="Flip camera" size={52} onPress={call.flipCamera} />
    </>
  );
}

function CallControls({ call }: { call: CallState }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "center", gap: 14 }}>
      <MicCamButtons call={call} />
    </View>
  );
}

function Lobby({ room, call }: { room: Room; call: CallState }) {
  const start = useMutation(api.rooms.start);
  const leave = useMutation(api.rooms.leave);
  const end = useMutation(api.rooms.end);
  const waitingFor = room.pendingInvites.map((p) => p.name);
  return (
    <View style={{ flex: 1, padding: 20, gap: 18 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <IconButton
          name="back"
          label="Leave lobby"
          onPress={() => leaveOrEnd(room, () => leave({ roomId: room._id }), () => end({ roomId: room._id }))}
        />
        <Text variant="bodyStrong">Lobby</Text>
        <View style={{ width: 44 }} />
      </View>
      <View style={{ gap: 4 }}>
        <Text soft>
          {room.title}, {plural(room.questionLimit, "question")}{room.adultMode ? ", 18+ mode" : ""}
        </Text>
        <Text variant="title">Waiting for everyone</Text>
      </View>
      <VideoTiles members={room.members} meId={room.me._id} call={call} style={{ flex: 1 }} />
      <CallProblem call={call} />
      <CallControls call={call} />
      {room.pendingInvites.length ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flexDirection: "row" }}>
            {room.pendingInvites.map((p, i) => (
              <View key={p._id} style={{ marginLeft: i ? -10 : 0, borderRadius: 18, borderWidth: 2, borderColor: c.bg }}>
                <Avatar id={p._id} name={p.name} url={p.avatarUrl} size={32} />
              </View>
            ))}
          </View>
          <Text variant="small" soft style={{ flex: 1 }}>
            Invited {waitingFor.join(" and ")}
          </Text>
        </View>
      ) : null}
      <View style={{ gap: 10 }}>
        {room.me.isHost ? (
          <>
            {seatsFree(room) ? <Button title="Invite friends" kind="outline" onPress={() => openInvite(room)} /> : null}
            <Button title="Start game" onPress={() => start({ roomId: room._id })} />
            {waitingFor.length ? (
              <Text variant="small" soft style={{ textAlign: "center" }}>
                You can start now. {waitingFor.join(" and ")} can join any time.
              </Text>
            ) : null}
          </>
        ) : (
          <Text soft style={{ textAlign: "center" }}>
            Waiting for {room.host?.name ?? "the host"} to start the game.
          </Text>
        )}
      </View>
    </View>
  );
}

/**
 * The host's deck moves show on their phone straight away; the server catches
 * up a moment later, and undoes the move if it refused it.
 */
function useDeckMoves(roomId: string) {
  const next = useMutation(api.rooms.next).withOptimisticUpdate((store) => {
    const room = store.getQuery(api.rooms.get, { roomId });
    if (!room) return;
    const index = room.currentIndex + 1;
    if (index >= room.questionLimit) return;
    if (index < room.revealedCount) {
      store.setQuery(api.rooms.get, { roomId }, { ...room, currentIndex: index });
    } else if (room.upcoming?.index === index) {
      store.setQuery(api.rooms.get, { roomId }, {
        ...room,
        currentIndex: index,
        revealedCount: index + 1,
        questions: [...room.questions, room.upcoming],
        upcoming: null,
      });
    }
  });
  const goTo = useMutation(api.rooms.goTo).withOptimisticUpdate((store, { index }) => {
    const room = store.getQuery(api.rooms.get, { roomId });
    if (room && index >= 0 && index < room.revealedCount) store.setQuery(api.rooms.get, { roomId }, { ...room, currentIndex: index });
  });
  return { next, goTo };
}

function Live({ room, call, onlineIds }: { room: Room; call: CallState; onlineIds: Set<string> }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { next, goTo } = useDeckMoves(id);
  const leave = useMutation(api.rooms.leave);
  const end = useMutation(api.rooms.end);
  const messages = useQuery(api.messages.list, { roomId: room._id });
  const [chatOpen, setChatOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  // Unread = other people's messages newer than when chat was last closed.
  const [seenAt, setSeenAt] = useState(0);
  const unread = chatOpen ? 0 : (messages ?? []).filter((m) => !m.mine && m.createdAt > seenAt).length;
  const openChat = () => setChatOpen(true);
  const closeChat = () => {
    setSeenAt(Math.max(seenAt, ...(messages ?? []).map((m) => m.createdAt)));
    setChatOpen(false);
  };
  // Short screens drop the card illustration so the question always fits.
  const { height } = useWindowDimensions();

  const current = room.questions.find((q) => q.index === room.currentIndex) ?? null;
  const fail = (e: unknown) => showError("Couldn't move the deck", e);

  return (
    <View style={{ flex: 1, padding: 20, paddingTop: 8, gap: 16 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} />
          <Text variant="small">
            Live, {room.members.length} {room.members.length === 1 ? "person" : "people"}
            {room.adultMode ? ", 18+" : ""}
          </Text>
        </View>
        {room.me.isHost && seatsFree(room) ? (
          <Pressable accessibilityRole="button" onPress={() => openInvite(room)} hitSlop={10}>
            <Text variant="smallStrong" color={palette.lilac}>
              Invite friends
            </Text>
          </Pressable>
        ) : (
          <Text variant="small" soft>
            {room.me.isHost ? "You're hosting" : `${room.host?.name ?? "The host"} is leading the deck`}
          </Text>
        )}
      </View>
      <VideoTiles members={room.members} meId={room.me._id} call={call} style={{ height: Math.max(170, Math.round(height * 0.3)) }} />
      <CallProblem call={call} />
      <SwipeDeck
        question={current}
        counter={`${room.currentIndex + 1} of ${room.questionLimit}`}
        isHost={room.me.isHost}
        canGoBack={room.currentIndex > 0}
        sceneHeight={height < 760 ? 0 : 80}
        onNext={() => next({ roomId: room._id }).catch(fail)}
        onPrevious={() => goTo({ roomId: room._id, index: room.currentIndex - 1 }).catch(fail)}
      />
      {room.me.isHost ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            small
            kind="secondary"
            title="Previous"
            disabled={room.currentIndex === 0}
            onPress={() => goTo({ roomId: room._id, index: room.currentIndex - 1 }).catch(fail)}
          />
          <Button
            small
            title={room.currentIndex + 1 >= room.questionLimit ? "Finish game" : "Next question"}
            icon="next"
            style={{ flex: 1 }}
            onPress={() => next({ roomId: room._id }).catch(fail)}
          />
        </View>
      ) : null}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <MicCamButtons call={call} />
        <IconButton name="chat" label={unread ? `Open chat, ${unread} new` : "Open chat"} size={52} badge={unread} onPress={openChat} />
        {room.me.isHost ? <IconButton name="deck" label="Deck overview" size={52} onPress={() => setDeckOpen(true)} /> : null}
        <IconButton
          name="end"
          label="Leave game"
          size={52}
          bg={c.accent}
          color="#FFFFFF"
          onPress={() => leaveOrEnd(room, () => leave({ roomId: room._id }), () => end({ roomId: room._id }))}
        />
      </View>
      <ChatSheet
        open={chatOpen}
        onClose={closeChat}
        roomId={room._id}
        members={room.members}
        onlineIds={onlineIds}
        meId={room.me._id}
      />
      <DeckOverview
        open={deckOpen}
        onClose={() => setDeckOpen(false)}
        title={room.title}
        questions={room.questions}
        currentIndex={room.currentIndex}
        questionLimit={room.questionLimit}
        memberCount={room.members.length}
        onPick={(index) => goTo({ roomId: room._id, index }).catch(fail)}
      />
    </View>
  );
}

function GameOver({ room }: { room: Room }) {
  const create = useMutation(api.rooms.create);
  const removeMessage = useMutation(api.messages.remove);
  const messages = useQuery(api.messages.list, { roomId: room._id });
  const [busy, setBusy] = useState(false);
  const others = room.members.filter((m) => m._id !== room.me._id);
  // Replay with whoever was still there at the end; a room holds 4, including you.
  const replayWith = others.filter((m) => m.leftAt === null).slice(0, 3);
  const minutes = room.startedAt && room.endedAt ? Math.max(1, Math.round((room.endedAt - room.startedAt) / 60000)) : null;
  const played = room.revealedCount;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const again = async () => {
    setBusy(true);
    try {
      const roomId = await create({
        mode: room.mode,
        categories: room.categories,
        questionLimit: room.questionLimit,
        adultMode: false,
        inviteeIds: replayWith.map((o) => o._id),
      });
      router.replace({ pathname: "/room/[id]", params: { id: roomId } });
    } catch (e) {
      showError("Couldn't start another round", e);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = (messageId: Id<"messages">) =>
    showDialog("Delete this message?", "It's removed for everyone who played.", [
      { label: "Cancel", kind: "cancel" },
      { label: "Delete", kind: "destructive", onPress: () => removeMessage({ messageId }).catch((e) => showError("Couldn't delete", e)) },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <View style={{ marginTop: 40, gap: 12 }}>
          <Text style={{ fontFamily: "Gloock_400Regular", fontSize: 88, lineHeight: 92, fontVariant: ["tabular-nums"] }} color={palette.lilac}>
            {played}/{room.questionLimit}
          </Text>
          <Text variant="display">{played >= room.questionLimit ? "That's the whole deck" : "Game over"}</Text>
          <Text soft>
            You played {room.title}
            {others.length ? ` with ${others.map((o) => o.name).join(", ")}` : ""}
            {minutes ? ` for ${minutes} ${minutes === 1 ? "minute" : "minutes"}` : ""}.
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }} accessibilityElementsHidden>
          {Array.from({ length: room.questionLimit }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i < played ? palette.lilac : c.surface }} />
          ))}
        </View>

        {room.questions.length ? (
          <View style={{ gap: 10 }}>
            <Text variant="bodyStrong">Questions</Text>
            {room.questions.map((q) => (
              <View key={q._id} style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ width: 6, borderRadius: 3, backgroundColor: CATEGORIES[q.category].color }} />
                <Text style={{ flex: 1 }}>{q.text}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <Text variant="bodyStrong">Chat</Text>
          {messages === undefined ? <SkeletonMessages /> : null}
          {messages?.length === 0 ? <Text soft>No one wrote anything in the chat.</Text> : null}
          {(messages ?? []).map((m) => (
            <Pressable
              key={m._id}
              disabled={!m.mine}
              accessibilityHint={m.mine ? "Long-press to delete" : undefined}
              onLongPress={() => confirmDelete(m._id)}
              style={{ backgroundColor: c.surface, borderRadius: 16, padding: 12, gap: 2 }}
            >
              <Text variant="small" soft>
                {m.mine ? "You" : (m.author?.name ?? "Someone")}
              </Text>
              <Text>{m.body}</Text>
            </Pressable>
          ))}
          {messages?.some((m) => m.mine) ? (
            <Text variant="small" soft>
              Long-press one of your messages to delete it.
            </Text>
          ) : null}
        </View>
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 8, gap: 12 }}>
        {replayWith.length ? <Button title="Play again with the same people" loading={busy} onPress={again} /> : null}
        <Button title="Back" kind="outline" onPress={goBack} />
      </View>
    </View>
  );
}
