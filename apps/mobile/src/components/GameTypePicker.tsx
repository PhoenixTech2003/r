import { router } from "expo-router";
import { Segmented } from "./ui";

const PATHS = { standard: "/new-game", custom: "/custom-mix", puzzle: "/new-puzzle" } as const;

/** Switches between the kinds of game on the New game screens. */
export function GameTypePicker({ value, invite }: { value: keyof typeof PATHS; invite?: string }) {
  return (
    <Segmented
      value={value}
      onChange={(next) => {
        if (next !== value) router.replace({ pathname: PATHS[next], params: invite ? { invite } : {} });
      }}
      options={[
        { value: "standard", label: "One category" },
        { value: "custom", label: "Custom mix" },
        { value: "puzzle", label: "Jigsaw" },
      ]}
    />
  );
}
