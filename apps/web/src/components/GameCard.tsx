"use client";

import { CATEGORIES, type CategoryId } from "@r/shared";
import { relativeDay } from "@/lib/dates";
import { Scene } from "./category";
import { Avatar, Text } from "./ui";

export const GAME_CARD_WIDTH = 236;

type Game = {
  title: string;
  categories: CategoryId[];
  people: { _id: string; name: string; avatarUrl: string | null }[];
  questionsPlayed: number;
  questionLimit: number;
  endedAt: number;
};

/** A finished game, drawn like one of its question cards. */
export function GameCard({ game, onPress }: { game: Game; onPress: () => void }) {
  const first = game.categories[0] ?? "fun";
  const { color, ink } = CATEGORIES[first];
  const names = game.people.map((p) => p.name);
  const progress = game.questionLimit ? Math.min(1, game.questionsPlayed / game.questionLimit) : 0;

  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={`${game.title}${names.length ? ` with ${names.join(" and ")}` : ""}, ${game.questionsPlayed} of ${game.questionLimit} questions, ${relativeDay(game.endedAt)}`}
      className="shrink-0 cursor-pointer snap-start overflow-hidden rounded-3xl text-left transition-transform active:scale-[0.98]"
      style={{ width: GAME_CARD_WIDTH, backgroundColor: color }}
    >
      <div className="relative h-24 px-2 pt-2">
        <Scene id={first} height={88} />
        <span
          className="absolute top-2.5 left-3 rounded-[10px] px-2 py-0.5 text-[12px] font-semibold"
          style={{ backgroundColor: "rgba(255,255,255,0.55)", color: ink }}
        >
          {relativeDay(game.endedAt)}
        </span>
        {game.categories.length > 1 ? (
          <div className="absolute top-3 right-3 flex gap-[3px]">
            {game.categories.slice(0, 5).map((cat) => (
              <span
                key={cat}
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: CATEGORIES[cat].color, border: `1.5px solid ${ink}` }}
              />
            ))}
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-2.5 p-3.5 pt-2.5">
        <div className="flex flex-col gap-0.5">
          <div className="font-display truncate text-[19px] leading-[23px]" style={{ color: ink }}>
            {game.title}
          </div>
          <div className="truncate text-[14px] leading-[20px]" style={{ color: ink, opacity: 0.8 }}>
            {names.length ? `with ${names.join(" and ")}` : "Just you"}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {game.people.length > 0 ? (
            <div className="flex">
              {game.people.slice(0, 3).map((p, i) => (
                <div
                  key={p._id}
                  className="rounded-full"
                  style={{ marginLeft: i ? -8 : 0, border: `2px solid ${color}` }}
                >
                  <Avatar id={p._id} name={p.name} url={p.avatarUrl} size={26} />
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-1 flex-col gap-1">
            <div className="relative h-[5px] overflow-hidden rounded-full">
              <div className="absolute inset-0 rounded-full" style={{ backgroundColor: ink, opacity: 0.18 }} />
              <div
                className="relative h-full rounded-full"
                style={{ backgroundColor: ink, width: `${progress * 100}%` }}
              />
            </div>
            <Text variant="label" color={ink} style={{ fontSize: 12 }}>
              {game.questionsPlayed} of {game.questionLimit} questions
            </Text>
          </div>
        </div>
      </div>
    </button>
  );
}
