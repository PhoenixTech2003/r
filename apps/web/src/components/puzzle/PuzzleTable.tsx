"use client";

import { puzzleProgress, puzzleProgressLabel } from "@r/shared";
import { Spinner, Text } from "@/components/ui";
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
  className = "",
}: {
  roomId: Id<"rooms">;
  solo: boolean;
  meId: string;
  members: { _id: string; name: string }[];
  className?: string;
}) {
  const c = useColors();
  const { puzzle, groups, ...moves } = usePuzzle(roomId, solo);
  if (!puzzle || !groups) {
    return (
      <div
        className={`flex min-h-0 items-center justify-center rounded-[22px] ${className}`}
        style={{ backgroundColor: c.surface }}
      >
        <Spinner size={26} />
      </div>
    );
  }
  return (
    <div className={`flex min-h-0 flex-col gap-2.5 ${className}`}>
      <PuzzleBoard
        key={puzzle._id}
        puzzle={puzzle}
        groups={groups}
        solo={solo}
        meId={meId}
        members={members}
        {...moves}
        className="flex-1"
      />
      <div className="flex shrink-0 items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: c.surface }}>
          <div
            className="h-full rounded-full transition-[width]"
            style={{ backgroundColor: c.presence, width: `${puzzleProgress(puzzle.pieceCount, groups.length) * 100}%` }}
          />
        </div>
        <Text variant="small" soft className="tabular-nums">
          {puzzleProgressLabel(puzzle.pieceCount, groups.length)}
        </Text>
      </div>
    </div>
  );
}
