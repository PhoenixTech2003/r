"use client";

import usePresence from "@convex-dev/presence/react";
import { CATEGORIES, MAX_ROOM_MEMBERS, darkTheme, palette, puzzleProgress } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { QuestionCard, Scene } from "@/components/category";
import { showDialog, showError } from "@/components/Dialog";
import { PuzzleTable } from "@/components/puzzle/PuzzleTable";
import { ChatSheet } from "@/components/room/ChatSheet";
import { DeckOverview } from "@/components/room/DeckOverview";
import { SwipeDeck } from "@/components/room/SwipeDeck";
import { VideoTiles } from "@/components/room/VideoTiles";
import { Skeleton, SkeletonMessages } from "@/components/Skeleton";
import { Avatar, Button, IconButton, Spinner, Text } from "@/components/ui";
import { useAgoraCall, type CallState } from "@/hooks/useAgoraCall";
import { useWakeLock } from "@/hooks/useWakeLock";
import { api, type Id } from "@/lib/api";
import { plural } from "@/lib/plural";
import { RoomTheme } from "@/theme/ThemeProvider";

type Room = NonNullable<FunctionReturnType<typeof api.rooms.get>>;
const c = darkTheme;
const HOST_GONE_MS = 20_000;

function subscribeResize(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}

function getViewportHeight() {
  return typeof window === "undefined" ? 840 : window.innerHeight;
}

function canDockChat() {
  return window.matchMedia("(min-width: 80rem)").matches;
}

export default function RoomRoute() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const room = useQuery(api.rooms.get, id ? { roomId: id } : "skip");

  return (
    <RoomTheme>
      <div
        className="flex min-h-dvh w-full flex-col overflow-x-clip safe-top safe-bottom"
        style={{ backgroundColor: c.bg, color: c.text }}
      >
        {!id || room === undefined ? (
          <RoomSkeleton />
        ) : room === null ? (
          <Gone />
        ) : room.status === "ended" ? (
          <GameOver room={room} />
        ) : !room.me.isMember ? (
          <JoinPrompt room={room} />
        ) : room.solo ? (
          <SoloPuzzle room={room} />
        ) : (
          <InRoom room={room} roomIdParam={id} />
        )}
      </div>
    </RoomTheme>
  );
}

/** "10 questions" or "48 pieces". */
function gameSize(room: Room) {
  return room.puzzle ? plural(room.puzzle.pieceCount, "piece") : plural(room.questionLimit, "question");
}

function RoomSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 p-5"
      aria-label="Loading game"
      role="status"
    >
      <Skeleton width="40%" height={16} />
      <div className="flex gap-3">
        <Skeleton width="48%" height={150} radius={22} />
        <Skeleton width="48%" height={150} radius={22} />
      </div>
      <Skeleton height={260} radius={28} />
      <Skeleton height={44} radius={22} />
    </div>
  );
}

function Gone() {
  const router = useRouter();
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 p-5">
      <Text variant="title" as="h1">
        This game isn’t available
      </Text>
      <Text soft>It may have ended, or the invite was cancelled.</Text>
      <Button title="Back to home" onPress={() => router.replace("/home")} />
    </div>
  );
}

function JoinPrompt({ room }: { room: Room }) {
  const router = useRouter();
  const join = useMutation(api.rooms.join);
  const decline = useMutation(api.rooms.decline);
  const [busy, setBusy] = useState(false);
  const first = room.categories[0] ?? "fun";
  const spotsLeft = MAX_ROOM_MEMBERS - room.members.length;
  if (room.status === "ended") return <Gone />;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-[18px] p-5 lg:grid lg:max-w-5xl lg:grid-cols-2 lg:content-center lg:gap-x-12 lg:gap-y-6">
      <div className="mt-3 flex flex-col gap-1.5">
        <Text soft>{room.host?.name ?? "Someone"} is hosting</Text>
        <Text variant="title" as="h1">
          {room.puzzle ? "Join the puzzle?" : `Join ${room.title}?`}
        </Text>
      </div>

      {room.puzzle ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-[28px] p-5 text-center lg:col-start-1 lg:row-span-4 lg:row-start-1" style={{ backgroundColor: c.surface }}>
          <Scene id="jigsaw" height={130} />
          <Text variant="heading">{gameSize(room)}</Text>
          <Text soft>Join to see the photo and solve the puzzle together.</Text>
        </div>
      ) : (
        <QuestionCard
          category={first}
          text={
            room.mode === "custom"
              ? `A mix of ${room.categories.map((k) => CATEGORIES[k].name).join(", ")}.`
              : CATEGORIES[first].description
          }
          counter={gameSize(room)}
          className="lg:col-start-1 lg:row-span-4 lg:row-start-1 lg:justify-center lg:gap-8"
          sceneHeight={96}
        />
      )}

      <div className="flex items-center gap-2.5">
        <div className="flex">
          {room.members.map((m, i) => (
            <div key={m._id} style={{ marginLeft: i ? -10 : 0 }}>
              <Avatar id={m._id} name={m.name} url={m.avatarUrl} size={40} />
            </div>
          ))}
        </div>
        <Text className="flex-1">
          {room.members.map((m) => m.name).join(" and ")} {room.members.length === 1 ? "is" : "are"} in.{" "}
          {spotsLeft} {spotsLeft === 1 ? "spot" : "spots"} left.
        </Text>
      </div>

      {room.adultMode && !room.me.adultModeOptIn ? (
        <Text soft variant="small">
          This game is in 18+ mode. If you join, it switches back to standard questions.
        </Text>
      ) : null}

      <div className="mt-auto flex flex-col gap-3">
        <Button
          title={room.puzzle ? "Join puzzle" : "Join game"}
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
            router.replace("/home");
          }}
        />
      </div>
    </div>
  );
}

function useHostWatch(
  room: Room,
  presenceState: { userId: string; online: boolean; lastDisconnected: number }[] | undefined,
) {
  const claimHost = useMutation(api.rooms.claimHost);
  const hostId = room.host?._id;
  const hostState = presenceState?.find((p) => p.userId === hostId);
  const hostOnline = hostState?.online ?? true;

  useEffect(() => {
    if (room.me.isHost || hostOnline || !presenceState) return;
    const wait = Math.max(0, HOST_GONE_MS - (Date.now() - (hostState?.lastDisconnected ?? 0))) + 1000;
    const t = window.setTimeout(() => {
      claimHost({ roomId: room._id }).catch(() => {});
    }, wait);
    return () => window.clearTimeout(t);
  }, [room.me.isHost, room._id, hostOnline, hostState?.lastDisconnected, presenceState, claimHost]);

  // Tell the person who just became host when the previous host leaves.
  const [prevHost, setPrevHost] = useState<{ id: string; name: string } | null>(
    room.host ? { id: room.host._id, name: room.host.name } : null,
  );
  const [handedOverFrom, setHandedOverFrom] = useState<string | null>(null);

  if (room.host && room.host._id !== prevHost?.id) {
    if (prevHost && room.host._id === room.me._id) {
      setHandedOverFrom(prevHost.name);
    }
    setPrevHost({ id: room.host._id, name: room.host.name });
  }

  return { handedOverFrom, dismiss: () => setHandedOverFrom(null) };
}

function HostHandoffModal({
  previousHostName,
  puzzle,
  onDismiss,
}: {
  previousHostName: string | null;
  puzzle: boolean;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!previousHostName) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previousHostName, onDismiss]);

  if (!previousHostName) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
      <button
        type="button"
        aria-label="Close"
        onClick={onDismiss}
        className="fixed inset-0 cursor-default"
        style={{ backgroundColor: "rgba(30,13,22,0.62)" }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="You’re now the host"
        className="r-zoom-in relative z-10 flex w-full max-w-sm flex-col gap-3 rounded-[28px] p-6 shadow-2xl"
        style={{ backgroundColor: palette.candle }}
      >
        <Text variant="title" color={palette.oxblood} as="h2">
          You’re now the host
        </Text>
        <Text color={palette.oxblood}>
          {puzzle
            ? `${previousHostName} left the puzzle. You can invite more friends, or end it for everyone.`
            : `${previousHostName} left the game, so the deck is yours. Swipe to the next question when everyone has talked it through.`}
        </Text>
        <Button
          title="Got it"
          onPress={onDismiss}
          style={{ backgroundColor: palette.oxblood, color: palette.peony }}
        />
      </div>
    </div>
  );
}

function InRoom({ room, roomIdParam }: { room: Room; roomIdParam: string }) {
  const presenceState = usePresence(api.presence, room._id, room.me._id);
  const call = useAgoraCall(room._id, true, { title: room.title });
  useWakeLock(true);
  const handoff = useHostWatch(room, presenceState);
  const onlineIds = useMemo(
    () => new Set((presenceState ?? []).filter((p) => p.online).map((p) => p.userId)),
    [presenceState],
  );

  return room.status === "lobby" ? (
    <Lobby room={room} call={call} />
  ) : (
    <>
      {room.game === "puzzle" ? (
        <LivePuzzle room={room} call={call} onlineIds={onlineIds} />
      ) : (
        <Live room={room} roomIdParam={roomIdParam} call={call} onlineIds={onlineIds} />
      )}
      <HostHandoffModal puzzle={room.game === "puzzle"} previousHostName={handoff.handedOverFrom} onDismiss={handoff.dismiss} />
    </>
  );
}

function seatsFree(room: Room) {
  return room.members.length + room.pendingInvites.length < MAX_ROOM_MEMBERS;
}

function inviteUrl(room: Room) {
  const qs = new URLSearchParams({
    roomId: room._id,
    mode: room.mode,
    categories: room.categories.join(","),
  });
  return `/invite-friends?${qs.toString()}`;
}

function leaveOrEnd(
  room: Room,
  goHome: () => void,
  leave: () => Promise<unknown>,
  end: () => Promise<unknown>,
) {
  if (room.game === "puzzle" && room.status === "live") {
    const alone = room.members.length === 1;
    showDialog(
      "Leave the puzzle?",
      alone ? "It’s saved, so you can come back to it from Home." : "The others can keep going, and you can rejoin.",
      [
        { label: "Cancel", kind: "cancel" },
        { label: "Leave", onPress: () => leave().then(goHome) },
        ...(room.me.isHost
          ? [{ label: "End puzzle for good", kind: "destructive" as const, onPress: () => end() }]
          : []),
      ],
    );
  } else if (room.me.isHost) {
    const message = room.puzzle
      ? room.members.length === 1
        ? "Leaving now will close the lobby and cancel the puzzle."
        : "You can leave another player in charge or end the puzzle for everyone."
      : "End it for everyone, or leave and hand the deck to the next person.";
    showDialog(room.puzzle ? "Leave the lobby?" : "Leave the game?", message, [
      { label: "Cancel", kind: "cancel" },
      ...(room.puzzle && room.members.length === 1 ? [] : [{ label: "Leave", onPress: () => leave().then(goHome) }]),
      { label: "End for everyone", kind: "destructive", onPress: () => end() },
    ]);
  } else {
    showDialog("Leave the game?", "You can rejoin while the game is still going.", [
      { label: "Cancel", kind: "cancel" },
      { label: "Leave", kind: "destructive", onPress: () => leave().then(goHome) },
    ]);
  }
}

/**
 * Call status & recovery banners: reconnecting notice, iOS/browser autoplay
 * audio unlock button, and camera/mic error + permission recovery hint.
 */
function CallProblem({ call }: { call: CallState }) {
  const showReconnecting = call.status === "reconnecting" && !call.error;
  if (!showReconnecting && !call.autoplayBlocked && !call.error) return null;

  return (
    <div className="flex shrink-0 flex-col gap-2">
      {showReconnecting ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5"
          style={{ backgroundColor: c.surface }}
        >
          <Spinner size={14} color={palette.lilac} />
          <Text variant="small" color={c.textSoft}>
            Reconnecting audio &amp; video…
          </Text>
        </div>
      ) : null}

      {call.autoplayBlocked ? (
        <button
          type="button"
          onClick={call.unlockAudio}
          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-opacity active:opacity-85"
          style={{ backgroundColor: palette.candle, color: palette.oxblood }}
        >
          <Text variant="smallStrong" color={palette.oxblood}>
            Tap to enable call audio
          </Text>
          <span
            className="rounded-full px-3 py-1 text-[12px] font-semibold"
            style={{ backgroundColor: palette.oxblood, color: palette.peony }}
          >
            Enable
          </span>
        </button>
      ) : null}

      {call.error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-[18px] p-2 pl-3.5 lg:flex-col lg:items-start lg:p-3.5"
          style={{ backgroundColor: c.surface }}
        >
          <Text variant="small">{call.error}</Text>
          <Button small className="shrink-0" title="Try again" onPress={call.retry} />
        </div>
      ) : null}
    </div>
  );
}

/** Mic, camera, and (when multiple cameras exist) flip. */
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
      {call.canFlipCamera ? (
        <IconButton name="flip" label="Flip camera" size={52} onPress={call.flipCamera} />
      ) : null}
    </>
  );
}

function CallControls({ call }: { call: CallState }) {
  return (
    <div className="flex shrink-0 items-center justify-center gap-3.5">
      <MicCamButtons call={call} />
    </div>
  );
}

function Lobby({ room, call }: { room: Room; call: CallState }) {
  const router = useRouter();
  const start = useMutation(api.rooms.start);
  const leave = useMutation(api.rooms.leave);
  const end = useMutation(api.rooms.end);
  const waitingFor = room.pendingInvites.map((p) => p.name);
  const goHome = () => router.replace("/home");

  return (
    <div className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-4 p-5 lg:grid lg:max-w-7xl lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr_auto_1fr] lg:gap-x-10 lg:p-8">
      <header className="flex shrink-0 items-center justify-between lg:col-span-2">
        <IconButton
          name="back"
          label="Leave lobby"
          onPress={() => leaveOrEnd(room, goHome, () => leave({ roomId: room._id }), () => end({ roomId: room._id }))}
        />
        <Text variant="bodyStrong">Lobby</Text>
        <div className="w-11" />
      </header>

      <div className="flex shrink-0 flex-col gap-1 lg:self-end">
        <Text soft>
          {room.title}, {gameSize(room)}
          {room.adultMode ? ", 18+ mode" : ""}
        </Text>
        <Text variant="title" as="h1">
          Waiting for everyone
        </Text>
      </div>

      <div className="contents lg:col-start-1 lg:row-span-3 lg:row-start-2 lg:flex lg:min-h-0 lg:flex-col lg:gap-4">
        <VideoTiles members={room.members} meId={room.me._id} call={call} className="min-h-[200px] flex-1" />
        <CallProblem call={call} />
        <CallControls call={call} />
      </div>
      {room.pendingInvites.length ? (
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="flex">
            {room.pendingInvites.map((p, i) => (
              <div
                key={p._id}
                className="rounded-full"
                style={{ marginLeft: i ? -10 : 0, border: `2px solid ${c.bg}` }}
              >
                <Avatar id={p._id} name={p.name} url={p.avatarUrl} size={32} />
              </div>
            ))}
          </div>
          <Text variant="small" soft className="flex-1">
            Invited {waitingFor.join(" and ")}
          </Text>
        </div>
      ) : null}

      <div className="flex shrink-0 flex-col gap-2.5 sm:mx-auto sm:w-full sm:max-w-md lg:row-start-4">
        {room.me.isHost ? (
          <>
            {seatsFree(room) ? (
              <Button title="Invite friends" kind="outline" onPress={() => router.push(inviteUrl(room))} />
            ) : null}
            <Button title={room.puzzle ? "Start puzzle" : "Start game"} onPress={() => start({ roomId: room._id }).catch((e) => showError("Couldn't start", e))} />
            {waitingFor.length ? (
              <Text variant="small" soft className="text-center">
                You can start now. {waitingFor.join(" and ")} can join any time.
              </Text>
            ) : null}
          </>
        ) : (
          <Text soft className="text-center">
            Waiting for {room.host?.name ?? "the host"} to start the game.
          </Text>
        )}
      </div>
    </div>
  );
}

function confirmReport(room: Room, report: () => Promise<unknown>) {
  showDialog("Report this photo?", `We’ll look at the photo ${room.host?.name ?? "someone"}’s puzzle uses.`, [
    { label: "Cancel", kind: "cancel" },
    {
      label: "Report",
      kind: "destructive",
      onPress: () =>
        report()
          .then(() => showDialog("Thanks for telling us", "Your report was sent."))
          .catch((e) => showError("Couldn't send your report", e)),
    },
  ]);
}

/** A puzzle for one: no call, chat or lobby. It's saved as you go. */
function SoloPuzzle({ room }: { room: Room }) {
  const router = useRouter();
  const end = useMutation(api.rooms.end);
  useWakeLock(true);
  return (
    <div className="mx-auto flex h-dvh w-full max-w-[1440px] flex-col gap-3 px-3 pt-2.5 pb-4 lg:px-8 lg:py-5">
      <header className="flex shrink-0 items-center gap-3">
        <IconButton name="back" label="Back to home" onPress={() => router.replace("/home")} />
        <Text variant="bodyStrong" as="h1" className="flex-1">
          {room.title}
        </Text>
        <Button
          small
          kind="secondary"
          title="End puzzle"
          onPress={() =>
            showDialog("End this puzzle?", "You won’t be able to resume it. To keep your progress, use the back arrow instead.", [
              { label: "Cancel", kind: "cancel" },
              {
                label: "End puzzle",
                kind: "destructive",
                onPress: () => end({ roomId: room._id }).catch((e) => showError("Couldn't end the puzzle", e)),
              },
            ])
          }
        />
      </header>
      <PuzzleTable roomId={room._id} solo meId={room.me._id} members={room.members} className="flex-1" />
    </div>
  );
}

function LivePuzzle({ room, call, onlineIds }: { room: Room; call: CallState; onlineIds: Set<string> }) {
  const router = useRouter();
  const leave = useMutation(api.rooms.leave);
  const end = useMutation(api.rooms.end);
  const report = useMutation(api.puzzles.reportPhoto);
  const isOwner = useQuery(api.puzzles.get, { roomId: room._id })?.isOwner ?? true;
  const chat = useChat(room);
  const goHome = () => router.replace("/home");

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[1600px] flex-col gap-3 px-3 pt-2.5 pb-4 lg:gap-4 lg:px-8 lg:py-5">
      <header className="flex shrink-0 items-center justify-between gap-3 px-2 lg:px-0">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.accent }} />
          <Text variant="small">Live, {room.members.length === 1 ? "1 person" : `${room.members.length} people`}</Text>
        </div>
        <div className="flex items-center gap-4">
          {!isOwner ? (
            <button
              type="button"
              onClick={() => confirmReport(room, () => report({ roomId: room._id }))}
              className="cursor-pointer py-1"
            >
              <Text variant="small" soft>
                Report photo
              </Text>
            </button>
          ) : null}
          {room.me.isHost && seatsFree(room) ? (
            <button type="button" onClick={() => router.push(inviteUrl(room))} className="cursor-pointer py-1">
              <Text variant="smallStrong" color={palette.lilac}>
                Invite friends
              </Text>
            </button>
          ) : null}
        </div>
      </header>

      <div
        className={`flex min-h-0 flex-1 flex-col gap-3 lg:grid lg:gap-5 ${
          chat.open && chat.docked
            ? "lg:grid-cols-[14rem_minmax(0,1fr)_22rem]"
            : "lg:grid-cols-[14rem_minmax(0,1fr)]"
        }`}
      >
        <div className="flex shrink-0 flex-col gap-3 lg:min-h-0">
          <VideoTiles
            members={room.members}
            meId={room.me._id}
            call={call}
            className={`h-[18dvh] min-h-[84px] lg:h-auto lg:flex-1 ${call.error ? "max-lg:hidden" : ""}`}
          />
          <CallProblem call={call} />
        </div>
        <PuzzleTable
          roomId={room._id}
          solo={false}
          meId={room.me._id}
          members={room.members}
          className="flex-1"
        />
        <ChatSheet
          open={chat.open}
          docked={chat.docked}
          onClose={chat.close}
          roomId={room._id}
          members={room.members}
          onlineIds={onlineIds}
          meId={room.me._id}
        />
      </div>

      <footer className="flex shrink-0 items-center justify-center gap-3 lg:gap-4">
        {!call.error ? <MicCamButtons call={call} /> : null}
        <ChatButton chat={chat} />
        <IconButton
          name="end"
          label="Leave game"
          size={52}
          bg={c.accent}
          color="#FFFFFF"
          onPress={() => leaveOrEnd(room, goHome, () => leave({ roomId: room._id }), () => end({ roomId: room._id }))}
        />
      </footer>
    </div>
  );
}

/** Whether chat is open, and how many messages came in since it was last closed. */
function useChat(room: Room) {
  const messages = useQuery(api.messages.list, { roomId: room._id });
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0);
  const docked = useSyncExternalStore(subscribeResize, canDockChat, () => false);
  return {
    open,
    docked,
    unread: open ? 0 : (messages ?? []).filter((m) => !m.mine && m.createdAt > seenAt).length,
    show: () => setOpen(true),
    close: () => {
      setSeenAt(Math.max(seenAt, ...(messages ?? []).map((m) => m.createdAt)));
      setOpen(false);
    },
  };
}

function ChatButton({ chat }: { chat: ReturnType<typeof useChat> }) {
  return (
    <IconButton
      name="chat"
      label={chat.open ? "Hide chat" : chat.unread ? `Open chat, ${chat.unread} new` : "Open chat"}
      size={52}
      badge={chat.unread}
      onPress={chat.open ? chat.close : chat.show}
    />
  );
}

/**
 * The host's deck moves show immediately; the server catches up a moment later
 * and rolls back if it refused the move.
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
    if (room && index >= 0 && index < room.revealedCount) {
      store.setQuery(api.rooms.get, { roomId }, { ...room, currentIndex: index });
    }
  });

  return { next, goTo };
}

function Live({
  room,
  roomIdParam,
  call,
  onlineIds,
}: {
  room: Room;
  roomIdParam: string;
  call: CallState;
  onlineIds: Set<string>;
}) {
  const router = useRouter();
  const { next, goTo } = useDeckMoves(roomIdParam);
  const leave = useMutation(api.rooms.leave);
  const end = useMutation(api.rooms.end);
  const chat = useChat(room);
  const [deckOpen, setDeckOpen] = useState(false);
  const height = useSyncExternalStore(subscribeResize, getViewportHeight, () => 840);

  const current = room.questions.find((q) => q.index === room.currentIndex) ?? null;
  const fail = (e: unknown) => showError("Couldn't move the deck", e);
  const goHome = () => router.replace("/home");

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[1440px] flex-col gap-3.5 px-5 pt-2.5 pb-4 lg:gap-5 lg:px-8 lg:py-5">
      <header className="flex shrink-0 items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.accent }} />
          <Text variant="small">
            Live, {room.members.length} {room.members.length === 1 ? "person" : "people"}
            {room.adultMode ? ", 18+" : ""}
          </Text>
          <Text variant="small" soft className="hidden sm:inline">
            · {room.title}
          </Text>
        </div>

        {room.me.isHost && seatsFree(room) ? (
          <button
            type="button"
            onClick={() => router.push(inviteUrl(room))}
            className="cursor-pointer py-1 transition-opacity hover:opacity-85"
          >
            <Text variant="smallStrong" color={palette.lilac}>
              Invite friends
            </Text>
          </button>
        ) : (
          <Text variant="small" soft>
            {room.me.isHost ? "You're hosting" : `${room.host?.name ?? "The host"} is leading the deck`}
          </Text>
        )}
      </header>

      <div
        className={`flex min-h-0 flex-1 flex-col gap-3.5 lg:grid lg:gap-6 ${
          chat.open && chat.docked
            ? "grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_22rem]"
            : "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]"
        }`}
      >
        <div className="flex shrink-0 flex-col gap-3 lg:min-h-0 lg:flex-1">
          <VideoTiles
            members={room.members}
            meId={room.me._id}
            call={call}
            className="h-[30dvh] min-h-[168px] max-h-[260px] lg:h-full lg:max-h-none lg:flex-1"
          />
          <CallProblem call={call} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-center gap-3.5 lg:gap-4">
          <SwipeDeck
            question={current}
            counter={`${room.currentIndex + 1} of ${room.questionLimit}`}
            isHost={room.me.isHost}
            canGoBack={room.currentIndex > 0}
            sceneHeight={height < 760 ? 0 : 80}
            shortcutsDisabled={(chat.open && !chat.docked) || deckOpen}
            onNext={() => next({ roomId: room._id }).catch(fail)}
            onPrevious={() => goTo({ roomId: room._id, index: room.currentIndex - 1 }).catch(fail)}
            className="min-h-[210px] lg:max-h-[560px]"
          />

          {room.me.isHost ? (
            <div className="flex shrink-0 gap-2.5">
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
                className="flex-1"
                onPress={() => next({ roomId: room._id }).catch(fail)}
              />
            </div>
          ) : null}
        </div>

        <ChatSheet
          open={chat.open}
          docked={chat.docked}
          onClose={chat.close}
          roomId={room._id}
          members={room.members}
          onlineIds={onlineIds}
          meId={room.me._id}
        />
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-2 lg:justify-center lg:gap-4">
        <MicCamButtons call={call} />
        <ChatButton chat={chat} />
        {room.me.isHost ? (
          <IconButton name="deck" label="Deck overview" size={52} onPress={() => setDeckOpen(true)} />
        ) : null}
        <IconButton
          name="end"
          label="Leave game"
          size={52}
          bg={c.accent}
          color="#FFFFFF"
          onPress={() => leaveOrEnd(room, goHome, () => leave({ roomId: room._id }), () => end({ roomId: room._id }))}
        />
      </footer>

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
    </div>
  );
}

/** The finished picture (or how far they got), and what can be done with the photo. */
function PuzzleResult({ room, puzzle, minutes }: { room: Room; puzzle: NonNullable<Room["puzzle"]>; minutes: number | null }) {
  const details = useQuery(api.puzzles.get, { roomId: room._id });
  const deletePhoto = useMutation(api.puzzles.deletePhoto);
  const report = useMutation(api.puzzles.reportPhoto);
  const done = puzzle.groupsLeft === 1;
  const others = room.members.filter((m) => m._id !== room.me._id);
  return (
    <>
      {details?.imageUrl && done ? (
        <img
          src={details.imageUrl}
          alt="The finished puzzle"
          className="max-h-[50dvh] w-fit max-w-full rounded-[22px] object-contain"
        />
      ) : !done ? (
        <div
          className="font-display text-[80px] leading-[84px] tabular-nums sm:text-[88px] sm:leading-[92px]"
          style={{ color: palette.lilac }}
        >
          {Math.min(99, Math.round(puzzleProgress(puzzle.pieceCount, puzzle.groupsLeft) * 100))}%
        </div>
      ) : null}
      <Text variant="display" as="h1">
        {done ? "Every piece in place" : "Puzzle ended"}
      </Text>
      <Text soft>
        {gameSize(room)}
        {minutes ? `, ${minutes} min` : ""}
        {others.length ? ` with ${others.map((o) => o.name).join(", ")}` : ""}
      </Text>
      {details?.imageUrl ? (
        <div className={`flex flex-wrap items-center gap-3 ${room.solo ? "justify-center" : ""}`}>
          <Text variant="small" soft>
            The photo is deleted 30 days after the game.
          </Text>
          <button
            type="button"
            className="cursor-pointer py-1"
            onClick={() =>
              details.isOwner
                ? showDialog("Delete this photo?", "It’s removed for everyone who played.", [
                    { label: "Cancel", kind: "cancel" },
                    {
                      label: "Delete",
                      kind: "destructive",
                      onPress: () =>
                        deletePhoto({ roomId: room._id }).catch((e) => showError("Couldn't delete the photo", e)),
                    },
                  ])
                : confirmReport(room, () => report({ roomId: room._id }))
            }
          >
            <Text variant="smallStrong" color={palette.lilac}>
              {details.isOwner ? "Delete it now" : "Report photo"}
            </Text>
          </button>
        </div>
      ) : null}
    </>
  );
}

function GameOver({ room }: { room: Room }) {
  const router = useRouter();
  const create = useMutation(api.rooms.create);
  const removeMessage = useMutation(api.messages.remove);
  const messages = useQuery(api.messages.list, room.solo ? "skip" : { roomId: room._id });
  const [busy, setBusy] = useState(false);

  const others = room.members.filter((m) => m._id !== room.me._id);
  const replayWith = others.filter((m) => m.leftAt === null).slice(0, 3);
  const minutes =
    room.startedAt && room.endedAt ? Math.max(1, Math.round((room.endedAt - room.startedAt) / 60000)) : null;
  const played = room.revealedCount;

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.replace("/home");
    }
  };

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
      router.replace(`/room/${roomId}`);
    } catch (e) {
      showError("Couldn't start another round", e);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = (messageId: Id<"messages">) =>
    showDialog("Delete this message?", "It's removed for everyone who played.", [
      { label: "Cancel", kind: "cancel" },
      {
        label: "Delete",
        kind: "destructive",
        onPress: () => removeMessage({ messageId }).catch((e) => showError("Couldn't delete", e)),
      },
    ]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col lg:max-w-6xl lg:px-8">
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 lg:grid lg:grid-cols-2 lg:content-start lg:gap-x-10">
        <div className={`mt-8 flex flex-col gap-3 lg:col-span-2 ${room.solo ? "items-center text-center" : ""}`}>
          {room.puzzle ? (
            <PuzzleResult room={room} puzzle={room.puzzle} minutes={minutes} />
          ) : (
            <>
              <div
                className="font-display text-[80px] leading-[84px] tabular-nums sm:text-[88px] sm:leading-[92px]"
                style={{ color: palette.lilac }}
              >
                {played}/{room.questionLimit}
              </div>
              <Text variant="display" as="h1">
                {played >= room.questionLimit ? "That's the whole deck" : "Game over"}
              </Text>
            </>
          )}
          {!room.puzzle ? (
            <Text soft>
              You played {room.title}
              {others.length ? ` with ${others.map((o) => o.name).join(", ")}` : ""}
              {minutes ? ` for ${minutes} ${minutes === 1 ? "minute" : "minutes"}` : ""}.
            </Text>
          ) : null}
        </div>

        {room.puzzle ? null : (
          <div className="flex gap-1.5 lg:col-span-2" aria-hidden="true">
            {Array.from({ length: room.questionLimit }, (_, i) => (
              <div
                key={i}
                className="h-2 flex-1 rounded-full"
                style={{ backgroundColor: i < played ? palette.lilac : c.surface }}
              />
            ))}
          </div>
        )}

        {room.questions.length ? (
          <section className="flex flex-col gap-2.5">
            <Text variant="bodyStrong" as="h2">
              Questions
            </Text>
            {room.questions.map((q) => (
              <div key={q._id} className="flex gap-3">
                <div
                  className="w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: CATEGORIES[q.category].color }}
                />
                <Text className="flex-1">{q.text}</Text>
              </div>
            ))}
          </section>
        ) : null}

        <section className={room.solo ? "hidden" : "flex flex-col gap-2.5"}>
          <Text variant="bodyStrong" as="h2">
            Chat
          </Text>
          {messages === undefined ? <SkeletonMessages /> : null}
          {messages?.length === 0 ? <Text soft>No one wrote anything in the chat.</Text> : null}
          {(messages ?? []).map((m) => (
            <div
              key={m._id}
              onContextMenu={
                m.mine
                  ? (e) => {
                      e.preventDefault();
                      confirmDelete(m._id);
                    }
                  : undefined
              }
              className="group flex items-start justify-between gap-3 rounded-2xl p-3"
              style={{ backgroundColor: c.surface }}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Text variant="small" soft>
                  {m.mine ? "You" : (m.author?.name ?? "Someone")}
                </Text>
                <Text className="break-words whitespace-pre-wrap">{m.body}</Text>
              </div>
              {m.mine ? (
                <button
                  type="button"
                  onClick={() => confirmDelete(m._id)}
                  className="shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[12px] font-semibold transition-opacity hover:opacity-100 focus-visible:opacity-100 lg:opacity-70 lg:group-hover:opacity-100"
                  style={{ backgroundColor: c.bg, color: c.textSoft }}
                >
                  Delete
                </button>
              ) : null}
            </div>
          ))}
        </section>
      </div>

      <div className="flex shrink-0 flex-col gap-3 p-5 pt-2 lg:flex-row lg:justify-center">
        {room.puzzle ? (
          <Button title="New puzzle" onPress={() => router.push("/new-puzzle")} />
        ) : replayWith.length ? (
          <Button title="Play again with the same people" loading={busy} onPress={again} />
        ) : null}
        <Button title={room.puzzle ? "Back to home" : "Back"} kind="outline" onPress={room.puzzle ? () => router.replace("/home") : goBack} />
      </div>
    </div>
  );
}
