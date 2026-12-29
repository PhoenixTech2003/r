"use client";

import { applyDrop } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api, type Id } from "@/lib/api";

export type Puzzle = NonNullable<FunctionReturnType<typeof api.puzzles.get>>;
export type Group = FunctionReturnType<typeof api.puzzles.groups>[number];
export type Drag = FunctionReturnType<typeof api.puzzles.drags>[number];

const NO_DRAGS: Drag[] = [];

/** The table's live state and moves. Drops show at once, then the server confirms them. */
export function usePuzzle(roomId: Id<"rooms">, solo: boolean) {
  const puzzle = useQuery(api.puzzles.get, { roomId });
  const groups = useQuery(api.puzzles.groups, { roomId });
  const drags = useQuery(api.puzzles.drags, solo ? "skip" : { roomId }) ?? NO_DRAGS;
  const grab = useMutation(api.puzzles.grab);
  const drag = useMutation(api.puzzles.drag);
  const drop = useMutation(api.puzzles.drop).withOptimisticUpdate((store, { groupId, dx, dy }) => {
    const spec = store.getQuery(api.puzzles.get, { roomId });
    const current = store.getQuery(api.puzzles.groups, { roomId });
    if (spec && current) store.setQuery(api.puzzles.groups, { roomId }, applyDrop(spec, current, groupId, dx, dy));
  });
  return { puzzle, groups, drags, grab, drag, drop };
}
