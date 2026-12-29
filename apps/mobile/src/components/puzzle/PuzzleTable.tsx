import { puzzleProgress, puzzleProgressLabel } from "@r/shared";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/ui";
import type { Id } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";
import { PuzzleBoard } from "./PuzzleBoard";
import { usePuzzle } from "./usePuzzle";

/** The board with its progress bar, connected to the room's puzzle. */
export function PuzzleTable({
  roomId,
  solo,
  meId,
  members,
}: {
  roomId: Id<"rooms">;
  solo: boolean;
  meId: string;
  members: { _id: string; name: string }[];
}) {
  const c = useColors();
  const { puzzle, groups, ...moves } = usePuzzle(roomId, solo);
  if (!puzzle || !groups) {
    return (
      <View style={{ flex: 1, borderRadius: 22, backgroundColor: c.surface, justifyContent: "center" }}>
        <ActivityIndicator color={c.text} accessibilityLabel="Loading puzzle" />
      </View>
    );
  }
  const busy = members.filter((m) => m._id !== meId && groups.some((g) => g.heldBy === m._id)).map((m) => m.name);
  return (
    <View style={{ flex: 1, gap: 8 }}>
      <PuzzleBoard key={puzzle._id} puzzle={puzzle} groups={groups} solo={solo} meId={meId} {...moves} style={{ flex: 1 }} />
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface, overflow: "hidden" }}>
        <View
          style={{ height: 6, backgroundColor: c.presence, width: `${puzzleProgress(puzzle.pieceCount, groups.length) * 100}%` }}
        />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <Text variant="small" soft style={{ fontVariant: ["tabular-nums"] }}>
          {puzzleProgressLabel(puzzle.pieceCount, groups.length)}
        </Text>
        <Text variant="small" soft numberOfLines={1} style={{ flexShrink: 1 }}>
          {busy.length ? `${busy.join(" and ")} ${busy.length === 1 ? "is" : "are"} moving pieces` : ""}
        </Text>
      </View>
    </View>
  );
}
