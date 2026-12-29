"use client";

import { DEFAULT_PUZZLE_SIZE, MAX_ROOM_MEMBERS, puzzleProgressLabel, puzzleSizeOptions, type PuzzleSize } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Scene } from "@/components/category";
import { showError } from "@/components/Dialog";
import { Icon } from "@/components/Icon";
import { Button, Loading, Screen, Segmented, Spinner, Text, TopBar } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { buildSearchParams } from "@/lib/gameParams";
import { processPuzzlePhoto, uploadImageBlob, type ProcessedPhoto } from "@/lib/upload";
import { useColors } from "@/theme/ThemeProvider";

function NewPuzzleContent() {
  const c = useColors();
  const router = useRouter();
  const invite = useSearchParams().get("invite") ?? undefined;
  const unfinished = useQuery(api.puzzles.unfinished);
  const getUploadUrl = useMutation(api.puzzles.generateUploadUrl);
  const create = useMutation(api.puzzles.create);
  const inputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);
  // Going back and forth between screens shouldn't upload the same photo again.
  const [uploaded, setUploaded] = useState<{ photo: ProcessedPhoto; imageId: Id<"_storage"> } | null>(null);
  const [size, setSize] = useState<PuzzleSize>(DEFAULT_PUZZLE_SIZE);
  const [players, setPlayers] = useState<"solo" | "friends">(invite ? "friends" : "solo");
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.previewUrl);
  }, [photo]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setPreparing(true);
    try {
      setPhoto(await processPuzzlePhoto(file));
    } catch (e) {
      showError("Couldn't use that photo", e);
    } finally {
      setPreparing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const next = async () => {
    if (!photo || busy) return;
    setBusy(true);
    try {
      let imageId = uploaded?.photo === photo ? uploaded.imageId : null;
      if (!imageId) {
        imageId = await uploadImageBlob(await getUploadUrl({}), photo.blob);
        setUploaded({ photo, imageId });
      }
      const { width, height } = photo;
      if (players === "solo") {
        const roomId = await create({ imageId, width, height, pieces: size, solo: true, inviteeIds: [] });
        router.replace(`/room/${roomId}`);
      } else {
        router.push(
          `/invite-friends${buildSearchParams({
            puzzle: imageId,
            width: String(width),
            height: String(height),
            pieces: String(size),
            invite,
          })}`,
        );
      }
    } catch (e) {
      showError("Couldn't start the puzzle", e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen wide>
      <TopBar title="Jigsaw puzzle" onBack={() => router.back()} />
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-hidden="true"
          onChange={(e) => void choose(e.target.files?.[0])}
        />
        <button
          type="button"
          aria-label={photo ? "Change photo" : "Choose a photo"}
          onClick={() => inputRef.current?.click()}
          disabled={preparing || busy}
          className="relative flex h-[clamp(10rem,28dvh,16rem)] w-full cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl transition-opacity active:opacity-85 lg:h-auto lg:min-h-80"
          style={{ backgroundColor: c.surface }}
        >
          {preparing ? (
            <Spinner color={c.text} size={26} />
          ) : (
            <>
              {photo ? (
                <img src={photo.previewUrl} alt="Your puzzle photo" className="h-[calc(100%-5rem)] w-full object-contain" />
              ) : (
                <Scene id="jigsaw" height="56%" />
              )}
              <span
                className="flex h-11 items-center gap-2 rounded-full px-5"
                style={{ backgroundColor: c.card }}
              >
                <Icon name="camera" size={20} color={c.text} />
                <Text variant="smallStrong">{photo ? "Change photo" : "Choose a photo"}</Text>
              </span>
            </>
          )}
        </button>

        <div className="flex flex-col gap-5 rounded-3xl p-4 lg:gap-7 lg:p-7" style={{ backgroundColor: c.card }}>
          <section className="flex flex-col gap-2">
            <Text variant="bodyStrong" as="h2">Who’s playing?</Text>
            <Segmented
              value={players}
              onChange={setPlayers}
              options={[
                { value: "solo", label: "Just me" },
                { value: "friends", label: "With friends" },
              ]}
            />
            <Text variant="small" soft>
              {players === "solo"
                ? "Your progress saves automatically."
                : `Solve together on a call with up to ${MAX_ROOM_MEMBERS - 1} friends.`}
            </Text>
          </section>
          <section className="flex flex-col gap-2">
            <Text variant="bodyStrong" as="h2">How many pieces?</Text>
            <Segmented
              value={size}
              onChange={setSize}
              options={puzzleSizeOptions(photo)}
            />
          </section>
          <Button
            title={players === "solo" ? "Start puzzle" : "Choose who to invite"}
            disabled={!photo || preparing}
            loading={busy}
            onPress={() => void next()}
          />
        </div>

        {unfinished?.length ? (
          <section className="flex flex-col gap-2.5 lg:col-span-2">
            <Text variant="bodyStrong" as="h2">
              Pick up where you left off
            </Text>
            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-3 lg:gap-4">
              {unfinished.map((p) => (
                <button
                  key={p.roomId}
                  type="button"
                  onClick={() => router.push(`/room/${p.roomId}`)}
                  className="flex cursor-pointer items-center gap-3 rounded-[18px] p-3 text-left transition-transform active:scale-[0.99]"
                  style={{ backgroundColor: c.card }}
                >
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                  ) : null}
                  <span className="flex min-w-0 flex-col">
                    <Text variant="bodyStrong">{p.solo ? "Just you" : "With friends"}</Text>
                    <Text variant="small" soft>
                      {puzzleProgressLabel(p.pieceCount, p.groupsLeft)}
                    </Text>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </Screen>
  );
}

export default function NewPuzzlePage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewPuzzleContent />
    </Suspense>
  );
}
