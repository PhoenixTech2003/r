"use client";

import { CATEGORIES } from "@r/shared";
import { usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "next/navigation";
import { Scene } from "@/components/category";
import { Skeleton } from "@/components/Skeleton";
import { Avatar, Button, EmptyState, Screen, Spinner, Text, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { monthYear, relativeDay } from "@/lib/dates";
import { useColors } from "@/theme/ThemeProvider";

type Game = FunctionReturnType<typeof api.rooms.historyPage>["page"][number];
type Stats = FunctionReturnType<typeof api.rooms.historyStats>;

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="flex flex-1 flex-col gap-0.5">
      <span className="font-display tabular-nums text-[30px] leading-[34px]" style={{ color }}>
        {value}
      </span>
      <Text variant="small" color={color} style={{ opacity: 0.8 }}>
        {label}
      </Text>
    </div>
  );
}

function Summary({ stats: { games, questions, people } }: { stats: Stats }) {
  const c = useColors();
  return (
    <div className="flex flex-col gap-3.5 rounded-[28px] p-5 lg:flex-row lg:items-center lg:gap-12 lg:px-9" style={{ backgroundColor: c.feature }}>
      <div className="flex items-end gap-2 lg:flex-1 lg:items-center">
        <Text
          variant="title"
          as="h2"
          color={c.onFeature}
          className="flex-1"
          style={{ fontSize: 24, lineHeight: "28px" }}
        >
          Every conversation so far
        </Text>
        <Scene id="start" width={110} height={70} />
      </div>
      <div className="flex gap-3 lg:flex-1">
        <Stat value={games} label={games === 1 ? "game" : "games"} color={c.onFeature} />
        <Stat value={questions} label={questions === 1 ? "question" : "questions"} color={c.onFeature} />
        <Stat value={people} label={people === 1 ? "person" : "people"} color={c.onFeature} />
      </div>
    </div>
  );
}

function GameRow({ game, onPress }: { game: Game; onPress: () => void }) {
  const c = useColors();
  const first = game.categories[0] ?? "fun";
  const cat = CATEGORIES[first];
  const minutes = Math.max(1, Math.round((game.endedAt - game.startedAt) / 60000));
  const names = game.people.map((p) => p.name);
  const progress = game.questionLimit ? Math.min(1, game.questionsPlayed / game.questionLimit) : 0;

  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={`${game.title}${names.length ? ` with ${names.join(" and ")}` : ""}, ${game.questionsPlayed} of ${game.questionLimit} questions, ${relativeDay(game.endedAt)}`}
      className="flex w-full cursor-pointer overflow-hidden rounded-[22px] text-left transition-transform active:scale-[0.98]"
      style={{ backgroundColor: c.card }}
    >
      <div
        className="relative flex w-[104px] shrink-0 items-end justify-center pb-1.5"
        style={{ backgroundColor: cat.color }}
      >
        <Scene id={first} width={104} height={74} />
        {game.categories.length > 1 ? (
          <div className="absolute top-2.5 left-2.5 flex gap-[3px]">
            {game.categories.slice(0, 4).map((id) => (
              <span
                key={id}
                className="h-[9px] w-[9px] rounded-full"
                style={{
                  backgroundColor: CATEGORIES[id].color,
                  border: `1.5px solid ${cat.ink}`,
                }}
              />
            ))}
          </div>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-baseline gap-2">
            <span className="font-display flex-1 truncate text-[18px] leading-[22px]" style={{ color: c.text }}>
              {game.title}
            </span>
            <Text variant="label" soft className="shrink-0" style={{ fontSize: 12 }}>
              {relativeDay(game.endedAt)}
            </Text>
          </div>
          <div className="truncate text-[14px] leading-[20px]" style={{ color: c.textSoft }}>
            {names.length ? `with ${names.join(" and ")}` : "Just you"}, {minutes} min
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {game.people.length > 0 ? (
            <div className="flex">
              {game.people.slice(0, 3).map((p, i) => (
                <div
                  key={p._id}
                  className="rounded-full"
                  style={{ marginLeft: i ? -8 : 0, border: `2px solid ${c.card}` }}
                >
                  <Avatar id={p._id} name={p.name} url={p.avatarUrl} size={24} />
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-1 flex-col gap-1">
            <div className="h-[5px] overflow-hidden rounded-full" style={{ backgroundColor: c.surface }}>
              <div
                className="h-full rounded-full"
                style={{ backgroundColor: c.accent, width: `${progress * 100}%` }}
              />
            </div>
            <Text variant="label" soft style={{ fontSize: 12 }}>
              {game.questionsPlayed} of {game.questionLimit} questions
            </Text>
          </div>
        </div>
      </div>
    </button>
  );
}

export default function HistoryPage() {
  const c = useColors();
  const router = useRouter();
  const stats = useQuery(api.rooms.historyStats);
  const { results, status, loadMore } = usePaginatedQuery(
    api.rooms.historyPage,
    {},
    { initialNumItems: 15 },
  );
  const loading = status === "LoadingFirstPage";

  const months: { title: string; data: Game[] }[] = [];
  for (const g of results) {
    const title = monthYear(g.endedAt);
    const last = months[months.length - 1];
    if (last?.title === title) last.data.push(g);
    else months.push({ title, data: [g] });
  }

  return (
    <Screen wide>
      <TopBar title="Game history" onBack={() => router.back()} />
      {stats?.games ? <Summary stats={stats} /> : null}

      {loading ? (
        <div className="flex flex-col gap-3.5" aria-label="Loading game history" role="status">
          <Skeleton height={150} radius={28} />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={104} radius={22} />
          ))}
        </div>
      ) : months.length === 0 && status === "Exhausted" ? (
        <EmptyState
          scene="deck"
          title="No games yet"
          body="Every game you finish lands here, with the questions you talked through."
          cta={{ label: "Start a game", onPress: () => router.push("/new-game") }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {months.map((section) => (
            <section key={section.title} className="flex flex-col gap-2.5">
              <Text variant="bodyStrong" as="h2" className="mt-1">
                {section.title}
              </Text>
              <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:gap-5">
                {section.data.map((g) => (
                  <GameRow
                    key={g.roomId}
                    game={g}
                    onPress={() => router.push(`/room/${g.roomId}`)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {status === "CanLoadMore" ? (
        <Button kind="secondary" title="Load more" onPress={() => loadMore(15)} />
      ) : status === "LoadingMore" ? (
        <div className="flex justify-center py-4">
          <Spinner color={c.textSoft} />
        </div>
      ) : null}
    </Screen>
  );
}
