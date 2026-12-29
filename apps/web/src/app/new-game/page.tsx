"use client";

import { GAME_LIBRARY } from "@r/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Scene } from "@/components/category";
import { Icon } from "@/components/Icon";
import { Loading, Screen, TopBar } from "@/components/ui";
import { buildSearchParams } from "@/lib/gameParams";

function GameLibrary() {
  const router = useRouter();
  const invite = useSearchParams().get("invite") ?? undefined;

  return (
    <Screen wide>
      <TopBar title="Game library" onBack={() => router.back()} />
      <div className="grid gap-4 pb-4 lg:grid-cols-2 lg:gap-6">
        {GAME_LIBRARY.map((game) => (
          <Link
            key={game.path}
            href={game.path + buildSearchParams({ invite })}
            className="group flex flex-col gap-2 rounded-[28px] p-5 text-[#4A1024] transition-transform active:scale-[0.99] lg:p-8"
            style={{ backgroundColor: game.background }}
          >
            <div className="flex items-center justify-between text-sm font-semibold">
              {game.players}
              <span className="rounded-full bg-white/60 p-2 group-hover:bg-white">
                <Icon name="next" size={20} />
              </span>
            </div>
            <Scene id={game.scene} height="clamp(6rem, 16dvh, 12rem)" />
            <h2 className="font-display text-[26px] leading-tight lg:text-4xl">{game.title}</h2>
            <p className="max-w-md text-sm leading-5 lg:text-base">{game.description}</p>
          </Link>
        ))}
      </div>
    </Screen>
  );
}

export default function NewGamePage() {
  return (
    <Suspense fallback={<Loading />}>
      <GameLibrary />
    </Suspense>
  );
}
