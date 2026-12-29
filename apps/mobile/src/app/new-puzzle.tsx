import { DEFAULT_PUZZLE_SIZE, MAX_ROOM_MEMBERS, puzzleProgressLabel, puzzleSizeOptions, type PuzzleSize } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Scene } from "@/components/category";
import { showError } from "@/components/Dialog";
import { Icon } from "@/components/Icon";
import { Button, Screen, Segmented, Text, TopBar } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { preparePuzzlePhoto, uploadPuzzlePhoto, type PuzzlePhoto } from "@/lib/puzzlePhoto";
import { useColors } from "@/theme/ThemeProvider";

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
    if (!photo || busy) return;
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

  return (
    <Screen>
      <TopBar title="Jigsaw puzzle" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photo ? "Change photo" : "Choose a photo"}
          disabled={preparing || busy}
          onPress={choose}
          style={({ pressed }) => ({
            height: 200,
            borderRadius: 24,
            overflow: "hidden",
            backgroundColor: c.surface,
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          {preparing ? (
            <ActivityIndicator color={c.text} accessibilityLabel="Preparing your photo" />
          ) : (
            <>
              {picked ? (
                <Image source={{ uri: picked.uri }} contentFit="contain" style={{ width: "100%", height: 120 }} />
              ) : (
                <Scene id="jigsaw" width={180} height={112} />
              )}
              <View style={{
                flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.card,
                borderRadius: 22, height: 44, paddingHorizontal: 20,
              }}>
                <Icon name="camera" size={20} color={c.text} />
                <Text variant="smallStrong">{picked ? "Change photo" : "Choose a photo"}</Text>
              </View>
            </>
          )}
        </Pressable>

        <View style={{ backgroundColor: c.card, borderRadius: 24, padding: 16, gap: 20 }}>
          <View style={{ gap: 8 }}>
            <Text variant="bodyStrong">Who’s playing?</Text>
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
          </View>
          <View style={{ gap: 8 }}>
            <Text variant="bodyStrong">How many pieces?</Text>
            <Segmented
              value={size}
              onChange={setSize}
              options={puzzleSizeOptions(photo)}
            />
          </View>
        </View>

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
