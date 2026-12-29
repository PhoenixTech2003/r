"use client";

import { MAX_ROOM_MEMBERS } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { showError } from "@/components/Dialog";
import { Icon } from "@/components/Icon";
import { SkeletonRows } from "@/components/Skeleton";
import { Avatar, Button, EmptyState, Loading, Screen, Text, TopBar } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { parseCategories, parseCount } from "@/lib/gameParams";
import { useColors } from "@/theme/ThemeProvider";

function InviteFriendsContent() {
  const c = useColors();
  const router = useRouter();
  const searchParams = useSearchParams();

  const roomId = searchParams.get("roomId") ?? undefined;
  const mode = searchParams.get("mode") === "custom" ? "custom" : "standard";
  const categoriesRaw = searchParams.get("categories") ?? undefined;
  const customGameId = searchParams.get("customGameId") ?? undefined;
  const countRaw = searchParams.get("count") ?? undefined;
  const adultRaw = searchParams.get("adult") ?? undefined;
  // Set when the invites are for a new jigsaw: the uploaded photo and its size.
  const puzzlePhoto = searchParams.get("puzzle") ?? undefined;
  const initialInvite = searchParams.get("invite") ?? undefined;

  const friends = useQuery(api.friends.list);
  const room = useQuery(api.rooms.get, roomId ? { roomId } : "skip");
  const create = useMutation(api.rooms.create);
  const createPuzzle = useMutation(api.puzzles.create);
  const inviteMore = useMutation(api.rooms.invite);

  const [picked, setPicked] = useState<Id<"profiles">[]>(() =>
    initialInvite ? [initialInvite as Id<"profiles">] : [],
  );
  const [busy, setBusy] = useState(false);

  const inRoom = new Set<string>(
    [...(room?.members ?? []), ...(room?.pendingInvites ?? [])].map((p) => p._id),
  );
  const taken = roomId ? Math.max(1, inRoom.size) : 1;
  const spots = Math.max(0, MAX_ROOM_MEMBERS - taken);
  const choices = (friends ?? []).filter((f) => !inRoom.has(f._id));

  const toggle = (id: Id<"profiles">) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= spots ? p : [...p, id]));

  const open = async () => {
    if (busy) return;
    setBusy(true);
    if (roomId) {
      try {
        await inviteMore({ roomId: roomId as Id<"rooms">, userIds: picked });
        router.back();
      } catch (e) {
        showError("Couldn't send invites", e);
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const newRoomId = puzzlePhoto
        ? await createPuzzle({
            imageId: puzzlePhoto as Id<"_storage">,
            width: Number(searchParams.get("width")),
            height: Number(searchParams.get("height")),
            pieces: Number(searchParams.get("pieces")),
            solo: false,
            inviteeIds: picked,
          })
        : await create({
            mode,
            categories: parseCategories(categoriesRaw),
            customGameId: customGameId ? (customGameId as Id<"customGames">) : undefined,
            questionLimit: parseCount(countRaw),
            adultMode: adultRaw === "1",
            inviteeIds: picked,
          });
      router.replace(`/room/${newRoomId}`);
    } catch (e) {
      showError("Couldn't open the room", e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen wide>
      <TopBar title="Invite friends" onBack={() => router.back()} />
      <div className="flex items-baseline justify-between gap-3">
        <Text variant="title" as="h2">
          Who’s playing?
        </Text>
        <Text variant="bodyStrong" className="tabular-nums">
          {picked.length + taken} of {MAX_ROOM_MEMBERS}
        </Text>
      </div>
      <Text soft>
        Rooms hold up to {MAX_ROOM_MEMBERS} people, including you. Invites stay open until the game ends.
      </Text>

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2 lg:gap-x-10">
        {friends === undefined ? <SkeletonRows count={4} /> : null}
        {friends !== undefined && choices.length === 0 ? (
          <EmptyState
            title={roomId ? "Everyone’s already invited" : "No friends to invite yet"}
            body={
              roomId
                ? "Add more friends to invite them here."
                : "You can still open the room and invite people later."
            }
          />
        ) : null}
        {choices.map((f) => {
          const on = picked.includes(f._id);
          const full = !on && picked.length >= spots;
          const disabled = f.inGame || full;
          return (
            <button
              key={f._id}
              type="button"
              role="checkbox"
              aria-checked={on}
              disabled={disabled}
              onClick={() => toggle(f._id)}
              className="flex min-h-[66px] w-full cursor-pointer items-center gap-3 py-2.5 text-left disabled:cursor-not-allowed"
              style={{
                borderBottom: `1px solid ${c.rule}`,
                opacity: disabled ? 0.5 : 1,
              }}
            >
              <Avatar
                id={f._id}
                name={f.name}
                url={f.avatarUrl}
                size={46}
                dot={f.inGame ? c.accent : f.online ? c.presence : null}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] leading-[23px] font-semibold" style={{ color: c.text }}>
                  {f.name}
                </div>
                <div className="truncate text-[14px] leading-[20px]" style={{ color: c.textSoft }}>
                  {f.inGame
                    ? "In another game"
                    : f.online
                      ? "Online"
                      : "Offline. They'll get a notification."}
                </div>
              </div>
              <span
                className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg"
                style={{
                  border: `2px solid ${c.text}`,
                  backgroundColor: on ? c.text : "transparent",
                }}
              >
                {on ? <Icon name="check" size={16} color={c.bg} strokeWidth={3} /> : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 py-2 lg:flex lg:justify-end" style={{ backgroundColor: c.bg }}>
        <Button
          className="w-full lg:min-w-72 lg:w-auto"
          title={
            roomId
              ? `Send ${picked.length === 1 ? "invite" : "invites"}`
              : picked.length
                ? `Invite ${picked.length} and open the room`
                : "Open the room"
          }
          disabled={Boolean(roomId) && picked.length === 0}
          loading={busy}
          onPress={() => void open()}
        />
      </div>
    </Screen>
  );
}

export default function InviteFriendsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <InviteFriendsContent />
    </Suspense>
  );
}
