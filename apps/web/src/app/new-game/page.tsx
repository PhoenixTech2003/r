"use client";

import { CATEGORY_IDS, type CategoryId } from "@r/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CategoryRow } from "@/components/category";
import { Button, Loading, Screen, Segmented, TopBar } from "@/components/ui";
import { buildSearchParams } from "@/lib/gameParams";
import { useColors } from "@/theme/ThemeProvider";

function NewGameContent() {
  const c = useColors();
  const router = useRouter();
  const searchParams = useSearchParams();
  const invite = searchParams.get("invite") ?? undefined;
  const [picked, setPicked] = useState<CategoryId | null>(null);

  return (
    <Screen>
      <TopBar title="New game" onBack={() => router.back()} />
      <Segmented
        value="standard"
        onChange={(v) => {
          if (v === "custom") {
            router.replace(`/custom-mix${buildSearchParams({ invite })}`);
          }
        }}
        options={[
          { value: "standard", label: "One category" },
          { value: "custom", label: "Custom mix" },
        ]}
      />
      <div className="flex flex-1 flex-col gap-3 pb-2">
        {CATEGORY_IDS.map((id) => (
          <CategoryRow
            key={id}
            category={id}
            selected={picked === id}
            onPress={() => setPicked(id)}
            ringColor={c.text}
            bgColor={c.bg}
          />
        ))}
      </div>
      <div className="sticky bottom-0 pt-2 pb-2" style={{ backgroundColor: c.bg }}>
        <Button
          title="Next"
          disabled={!picked}
          className="w-full"
          onPress={() => {
            if (!picked) return;
            router.push(
              `/game-settings${buildSearchParams({
                mode: "standard",
                categories: picked,
                invite,
              })}`,
            );
          }}
        />
      </div>
    </Screen>
  );
}

export default function NewGamePage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewGameContent />
    </Suspense>
  );
}
