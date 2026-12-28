"use client";

import { CATEGORIES, darkTheme, type CategoryId } from "@r/shared";
import { useEffect } from "react";
import { IconButton, Text } from "../ui";

type Q = { _id: string; index: number; text: string; category: CategoryId; answered: boolean };

/** Every card shown so far. The host taps one to take everyone back to it. */
export function DeckOverview({
  open,
  onClose,
  title,
  questions,
  currentIndex,
  questionLimit,
  onPick,
  memberCount,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  questions: Q[];
  currentIndex: number;
  questionLimit: number;
  onPick: (index: number) => void;
  memberCount: number;
}) {
  const c = darkTheme;
  const remaining = questionLimit - questions.length;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector('[role="alertdialog"]')) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Deck overview"
      className="fixed inset-0 z-40 flex flex-col safe-top safe-bottom"
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      <div className="mx-auto flex h-full w-full max-w-2xl flex-col lg:max-w-6xl lg:py-10 gap-[18px] p-5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <IconButton name="back" label="Back to game" onPress={onClose} bg={c.surface} color={c.text} />
          <div
            className="flex items-center gap-2 rounded-[22px] px-3.5 py-2.5"
            style={{ backgroundColor: c.surface }}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.accent }} />
            <Text variant="label" color={c.text}>
              Call still on, {memberCount} {memberCount === 1 ? "person" : "people"}
            </Text>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-1">
          <Text variant="title" color={c.text} as="h2">
            {title}
          </Text>
          <Text color={c.textSoft}>
            Question {currentIndex + 1} of {questionLimit}. Choose a card to take everyone back to it.
          </Text>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pb-4 lg:grid lg:grid-cols-2 lg:content-start lg:gap-4 lg:p-1">
          {questions.map((q) => {
            const now = q.index === currentIndex;
            const cat = CATEGORIES[q.category];
            return (
              <button
                key={q._id}
                type="button"
                aria-pressed={now}
                onClick={() => {
                  onPick(q.index);
                  onClose();
                }}
                className="flex cursor-pointer gap-3.5 rounded-[20px] p-4 text-left transition-transform active:scale-[0.99]"
                style={{
                  backgroundColor: now ? cat.color : c.bg,
                  border: now ? "1.5px solid transparent" : `1.5px solid ${c.surface}`,
                }}
              >
                <span
                  className="font-display min-w-[24px] text-[22px] leading-[26px] tabular-nums"
                  style={{ color: now ? cat.ink : c.text }}
                >
                  {q.index + 1}
                </span>
                <div className="flex flex-1 flex-col gap-1">
                  <Text color={now ? cat.ink : c.text}>{q.text}</Text>
                  <Text variant="label" color={now ? cat.ink : c.textSoft}>
                    {now ? "Showing now" : "Talked through. Go back to this card"}
                  </Text>
                </div>
              </button>
            );
          })}

          {remaining > 0 ? (
            <div
              className="rounded-[20px] p-4"
              style={{ border: "1.5px dashed #5a3a48" }}
            >
              <Text color={c.textSoft}>
                {remaining} more {remaining === 1 ? "question" : "questions"}, revealed one at a time
              </Text>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
