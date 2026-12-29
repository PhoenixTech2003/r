"use client";

import { DEFAULT_PUZZLE_SIZE, PUZZLE_SIZES, puzzleGrid, puzzleProgressLabel, type PuzzleSize } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { showError } from "@/components/Dialog";
import { GameTypePicker } from "@/components/GameTypePicker";
import { Icon } from "@/components/Icon";
import { Button, Loading, Screen, Section, Segmented, Spinner, Text, TopBar } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { buildSearchParams } from "@/lib/gameParams";
import { processPuzzlePhoto, uploadImageBlob, type ProcessedPhoto } from "@/lib/upload";
import { useColors } from "@/theme/ThemeProvider";

const SIZE_NAMES: Record<PuzzleSize, string> = { 12: "Quick", 24: "Easy", 48: "Medium", 96: "Hard" };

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

  const grid = photo ? puzzleGrid(size, photo.width, photo.height) : null;

  return (
    <Screen wide>
      <TopBar title="New game" onBack={() => router.back()} />
      <div className="lg:mx-auto lg:w-full lg:max-w-md">
        <GameTypePicker value="puzzle" invite={invite} />
      </div>
      <div className="flex flex-1 flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10">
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
          className="flex h-64 w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl transition-opacity active:opacity-85 lg:h-[26rem]"
          style={{ backgroundColor: c.surface, border: photo ? "none" : `2px dashed ${c.accent}` }}
        >
          {preparing ? (
            <Spinner color={c.text} size={26} />
          ) : photo ? (
            <img src={photo.previewUrl} alt="Your puzzle photo" className="h-full w-full object-contain" />
          ) : (
            <>
              <Icon name="camera" size={30} color={c.text} />
              <Text variant="bodyStrong">Choose a photo</Text>
              <Text variant="small" soft>
                It gets cut into pieces for you to put back together.
              </Text>
            </>
          )}
        </button>

        <div className="flex flex-1 flex-col gap-5">
          <Section title="Who’s playing?">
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
                ? "No call, no rush. Leave whenever you like and pick it up later."
                : "Up to 4 of you share one table on a call, and see each other’s moves live."}
            </Text>
          </Section>

          <Section title="How many pieces?">
            <Segmented
              value={String(size)}
              onChange={(v) => setSize(PUZZLE_SIZES.find((n) => String(n) === v) ?? DEFAULT_PUZZLE_SIZE)}
              options={PUZZLE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
            />
            <Text variant="small" soft>
              {SIZE_NAMES[size]}
              {grid ? `. Your photo makes ${grid.rows * grid.cols} pieces, ${grid.cols} across and ${grid.rows} down.` : "."}
            </Text>
          </Section>

          <div className="mt-auto pb-2">
            <Button
              title={players === "solo" ? "Start puzzle" : "Choose who to invite"}
              className="w-full"
              disabled={!photo || preparing}
              loading={busy}
              onPress={() => void next()}
            />
          </div>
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
