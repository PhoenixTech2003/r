"use client";

import { CATEGORIES, MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "@r/shared";
import { useQuery } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DepthMeter, Scene } from "@/components/category";
import { Button, IconButton, Loading, Screen, Section, Text, Toggle, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { buildSearchParams, parseCategories, parseCount } from "@/lib/gameParams";

function GameSettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode") === "custom" ? "custom" : "standard";
  const categoriesRaw = searchParams.get("categories") ?? "";
  const customGameId = searchParams.get("customGameId") ?? undefined;
  const name = searchParams.get("name") ?? undefined;
  const invite = searchParams.get("invite") ?? undefined;

  const categories = parseCategories(categoriesRaw);
  const first = categories[0] ?? "fun";
  const me = useQuery(api.profiles.me);
  const [count, setCount] = useState(() => parseCount(searchParams.get("count")));
  const [adult, setAdult] = useState(false);

  const cat = CATEGORIES[first];
  const title = mode === "custom" ? (name ?? "Custom mix") : cat.name;

  return (
    <Screen wide>
      <TopBar title="Game settings" onBack={() => router.back()} />
      <div className="flex flex-1 flex-col gap-5 lg:grid lg:grid-cols-2 lg:gap-10">
        <div
          className="flex items-end gap-2 rounded-3xl p-5 pr-3 pb-3 lg:flex-col-reverse lg:items-start lg:justify-center lg:gap-6 lg:p-10"
          style={{ backgroundColor: cat.color }}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 wrap-anywhere lg:flex-none">
            <Text variant="label" color={cat.ink}>
              {mode === "custom" ? `Custom mix of ${categories.length}` : "Category"}
            </Text>
            <Text variant="title" as="h2" color={cat.ink} className="max-lg:text-[26px]">
              {title}
            </Text>
            {mode === "standard" ? <DepthMeter category={first} /> : null}
          </div>
          <div className="h-[92px] w-[140px] shrink-0 lg:h-52 lg:w-full">
            <Scene id={first} height="100%" />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <Section>
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <Text variant="bodyStrong">Number of questions</Text>
                <Text variant="small" soft>
                  Up to {MAX_QUESTION_COUNT}
                </Text>
              </div>
              <div className="flex items-center gap-3.5">
                <IconButton
                  name="minus"
                  label="Fewer questions"
                  disabled={count <= MIN_QUESTION_COUNT}
                  onPress={() => setCount((n) => Math.max(MIN_QUESTION_COUNT, n - 1))}
                />
                <Text
                  variant="title"
                  className="tabular-nums min-w-[36px] text-center"
                  as="span"
                >
                  <span aria-live="polite">{count}</span>
                </Text>
                <IconButton
                  name="plus"
                  label="More questions"
                  disabled={count >= MAX_QUESTION_COUNT}
                  onPress={() => setCount((n) => Math.min(MAX_QUESTION_COUNT, n + 1))}
                />
              </div>
            </div>
          </Section>

          <Section>
            <Toggle
              label="18+ mode"
              description={
                me?.adultModeOptIn
                  ? "Everyone who joins needs 18+ mode on too. If someone doesn't, the game switches back to standard questions."
                  : "Turn on 18+ mode in your settings first."
              }
              value={adult}
              disabled={!me?.adultModeOptIn}
              onChange={setAdult}
            />
          </Section>

          <Text variant="small" soft>
            You’ll control the deck. Move to the next card when everyone has talked it through.
          </Text>

          <div className="mt-auto pb-2">
            <Button
              title="Choose who to invite"
              className="w-full"
              onPress={() =>
                router.push(
                  `/invite-friends${buildSearchParams({
                    mode,
                    categories: categoriesRaw || first,
                    customGameId,
                    name,
                    invite,
                    count: String(count),
                    adult: adult ? "1" : "0",
                  })}`,
                )
              }
            />
          </div>
        </div>
      </div>
    </Screen>
  );
}

export default function GameSettingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <GameSettingsContent />
    </Suspense>
  );
}
