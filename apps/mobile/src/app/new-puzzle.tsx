import { DEFAULT_PUZZLE_SIZE, PUZZLE_SIZES, puzzleGrid, puzzleProgressLabel, type PuzzleSize } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { showError } from "@/components/Dialog";
import { GameTypePicker } from "@/components/GameTypePicker";
import { Icon } from "@/components/Icon";
import { Button, Screen, Section, Segmented, Text, TopBar } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { preparePuzzlePhoto, uploadPuzzlePhoto, type PuzzlePhoto } from "@/lib/puzzlePhoto";
import { useColors } from "@/theme/ThemeProvider";

const SIZE_NAMES: Record<PuzzleSize, string> = { 12: "Quick", 24: "Easy", 48: "Medium", 96: "Hard" };

export default function NewPuzzle() {
  const c = useColors();
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const unfinished = useQuery(api.puzzles.unfinished);
  const getUploadUrl = useMutation(api.puzzles.generateUploadUrl);
  const create = useMutation(api.puzzles.create);
  const [picked, setPicked] = useState<{ uri: string; photo: PuzzlePhoto } | null>(null);
  // Going back and forth between screens shouldn't upload the same photo again.
  const [uploaded, setUploaded] = useState<{ photo: PuzzlePhoto; imageId: Id<"_storage"> } | null>(null);
  const [size, setSize] = useState<PuzzleSize>(DEFAULT_PUZZLE_SIZE);
  const [players, setPlayers] = useState<"solo" | "friends">(invite ? "friends" : "solo");
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const photo = picked?.photo ?? null;

  const choose = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      setPreparing(true);
      setPicked({ uri: asset.uri, photo: await preparePuzzlePhoto(asset.uri) });
    } catch (e) {
      showError("Couldn't use that photo", e);
    } finally {
      setPreparing(false);
    }
  };

  const next = async () => {
    if (!photo) return;
    setBusy(true);
    try {
      let imageId = uploaded?.photo === photo ? uploaded.imageId : null;
      if (!imageId) {
        imageId = await uploadPuzzlePhoto(await getUploadUrl({}), photo);
        setUploaded({ photo, imageId });
      }
      const { width, height } = photo;
      if (players === "solo") {
        const roomId = await create({ imageId, width, height, pieces: size, solo: true, inviteeIds: [] });
        router.dismissAll();
        router.replace({ pathname: "/room/[id]", params: { id: roomId } });
      } else {
        router.push({
          pathname: "/invite-friends",
          params: {
            puzzle: imageId,
            width: String(width),
            height: String(height),
            pieces: String(size),
            ...(invite ? { invite } : {}),
          },
        });
      }
    } catch (e) {
      showError("Couldn't start the puzzle", e);
    } finally {
      setBusy(false);
    }
  };

  const grid = photo ? puzzleGrid(size, photo.width, photo.height) : null;

  return (
    <Screen>
      <TopBar title="New game" onBack={() => router.back()} />
      <GameTypePicker value="puzzle" invite={invite} />
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photo ? "Change photo" : "Choose a photo"}
          onPress={choose}
          style={({ pressed }) => ({
            height: 230,
            borderRadius: 24,
            overflow: "hidden",
            backgroundColor: c.surface,
            borderWidth: picked ? 0 : 2,
            borderStyle: "dashed",
            borderColor: c.accent,
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            padding: picked ? 0 : 20,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          {preparing ? (
            <ActivityIndicator color={c.text} accessibilityLabel="Preparing your photo" />
          ) : picked ? (
            <Image source={{ uri: picked.uri }} contentFit="contain" style={{ width: "100%", height: "100%" }} />
          ) : (
            <>
              <Icon name="camera" size={30} color={c.text} />
              <Text variant="bodyStrong">Choose a photo</Text>
              <Text variant="small" soft style={{ textAlign: "center" }}>
                It gets cut into pieces for you to put back together.
              </Text>
            </>
          )}
        </Pressable>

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

        {unfinished?.length ? (
          <View style={{ gap: 10 }}>
            <Text variant="bodyStrong">Pick up where you left off</Text>
            {unfinished.map((p) => (
              <Pressable
                key={p.roomId}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/room/[id]", params: { id: p.roomId } })}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 18, backgroundColor: c.card }}
              >
                {p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={{ width: 56, height: 56, borderRadius: 12 }} /> : null}
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{p.solo ? "Just you" : "With friends"}</Text>
                  <Text variant="small" soft>
                    {puzzleProgressLabel(p.pieceCount, p.groupsLeft)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
      <View style={{ paddingBottom: 8 }}>
        <Button
          title={players === "solo" ? "Start puzzle" : "Choose who to invite"}
          disabled={!photo || preparing}
          loading={busy}
          onPress={next}
        />
      </View>
    </Screen>
  );
}
