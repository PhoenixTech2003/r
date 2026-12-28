"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { buildSearchParams } from "@/lib/gameParams";
import { Button, Screen, Segmented, TopBar } from "./ui";

export function CategoryPicker({
  mode,
  invite,
  children,
  disabled,
  busy,
  onNext,
}: {
  mode: "standard" | "custom";
  invite?: string;
  children: ReactNode;
  disabled: boolean;
  busy?: boolean;
  onNext: () => void;
}) {
  const router = useRouter();
  return (
    <Screen wide className="lg:grid lg:grid-cols-[1fr_min(35%,24rem)_1fr] lg:items-center">
      <TopBar title="New game" onBack={() => router.back()} />
      <Segmented
        value={mode}
        onChange={(value) => {
          if (value === mode) return;
          const path = value === "custom" ? "/custom-mix" : "/new-game";
          router.replace(path + buildSearchParams({ invite }));
        }}
        options={[
          { value: "standard", label: "One category" },
          { value: "custom", label: "Custom mix" },
        ]}
      />
      <div className="flex flex-1 flex-col lg:col-span-3 lg:row-start-2">{children}</div>
      <div className="sticky bottom-0 bg-(--r-bg) py-2 lg:static lg:col-start-3 lg:row-start-1 lg:justify-self-end lg:py-0">
        <Button
          title="Next"
          disabled={disabled}
          loading={busy}
          className="w-full lg:w-40"
          onPress={onNext}
        />
      </div>
    </Screen>
  );
}
