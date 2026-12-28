"use client";

import { CATEGORY_LIST } from "@r/shared";
import { useState, type ReactNode } from "react";
import { QuestionCard } from "./category";
import { Icon } from "./Icon";

function SampleDeck() {
  const [index, setIndex] = useState(0);
  const category = CATEGORY_LIST[index]!;
  const next = (index + 1) % CATEGORY_LIST.length;
  const after = (index + 2) % CATEGORY_LIST.length;

  return (
    <aside aria-label="Sample questions" className="hidden flex-col items-center gap-12 lg:flex">
      <div className="relative isolate w-4/5 max-w-[400px]" aria-live="polite">
        <div
          className="absolute inset-0 -z-10 -translate-x-6 -rotate-9 rounded-[28px]"
          style={{ backgroundColor: CATEGORY_LIST[after]!.color }}
        />
        <div
          className="absolute inset-0 -z-10 translate-x-6 rotate-9 rounded-[28px]"
          style={{ backgroundColor: CATEGORY_LIST[next]!.color }}
        />
        <QuestionCard
          category={category.id}
          text={category.sample}
          sceneHeight={172}
          className="min-h-[410px] gap-6 p-7 shadow-xl"
        />
      </div>
      <button
        type="button"
        className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 font-semibold hover:bg-(--r-surface)"
        onClick={() => setIndex(next)}
      >
        Another question <Icon name="next" size={18} />
      </button>
    </aside>
  );
}

export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <main className="safe-top mx-auto max-w-lg lg:grid lg:min-h-dvh lg:max-w-7xl lg:grid-cols-2 lg:items-center lg:gap-16 lg:px-16 lg:py-12">
      <div className="safe-bottom flex min-h-dvh flex-col gap-5 px-5 pt-3 lg:min-h-0 lg:px-0 lg:pt-0">
        {children}
      </div>
      <SampleDeck />
    </main>
  );
}
