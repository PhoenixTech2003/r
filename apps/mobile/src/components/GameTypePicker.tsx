import { router } from "expo-router";
import { Segmented } from "./ui";

const PATHS = { standard: "/new-cards", custom: "/custom-mix" } as const;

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
      ]}
    />
  );
}
