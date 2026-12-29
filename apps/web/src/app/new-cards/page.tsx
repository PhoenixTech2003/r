"use client";

import { CATEGORY_IDS, type CategoryId } from "@r/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CategoryPicker } from "@/components/CategoryPicker";
import { CategoryRow } from "@/components/category";
import { Loading } from "@/components/ui";
import { buildSearchParams } from "@/lib/gameParams";
import { useColors } from "@/theme/ThemeProvider";

function NewCardsContent() {
  const c = useColors();
  const router = useRouter();
  const searchParams = useSearchParams();
  const invite = searchParams.get("invite") ?? undefined;
  const [picked, setPicked] = useState<CategoryId | null>(null);

  return (
    <CategoryPicker
      mode="standard"
      invite={invite}
      disabled={!picked}
      onNext={() => {
        if (picked) {
          router.push(`/game-settings${buildSearchParams({ mode: "standard", categories: picked, invite })}`);
        }
      }}
    >
      <div className="flex flex-1 flex-col gap-3 pb-2 lg:grid lg:grid-cols-4 lg:gap-4">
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
    </CategoryPicker>
  );
}

export default function NewCardsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewCardsContent />
    </Suspense>
  );
}
