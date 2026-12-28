"use client";

import { CATEGORIES, DEPTH_LABEL, SCENES, type CategoryId, type SceneId } from "@r/shared";
import type { CSSProperties } from "react";
import { CategoryIcon, Icon } from "./Icon";
import { Text } from "./ui";

function prepareSvg(xml: string): string {
  return xml.replaceAll("Gloock_400Regular", "var(--font-gloock), Georgia, serif");
}

export function Scene({ id, width, height }: { id: SceneId; width?: number | string; height: number | string }) {
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-end justify-center overflow-hidden [&>svg]:h-full [&>svg]:w-auto [&>svg]:max-w-full"
      style={{ width: width ?? "100%", height }}
      dangerouslySetInnerHTML={{ __html: prepareSvg(SCENES[id]) }}
    />
  );
}

export function DepthMeter({ category }: { category: CategoryId }) {
  const { depth, ink } = CATEGORIES[category];
  return (
    <div className="flex items-center gap-1.5" aria-label={`Depth: ${DEPTH_LABEL[depth]}`}>
      <div className="flex gap-[3px]">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-[5px] w-3.5 rounded-full"
            style={{ backgroundColor: ink, opacity: i < depth ? 1 : 0.28 }}
          />
        ))}
      </div>
      <span className="text-[12px] leading-[18px] font-semibold" style={{ color: ink }}>
        {DEPTH_LABEL[depth]}
      </span>
    </div>
  );
}

function Check({ ink, bg }: { ink: string; bg: string }) {
  return (
    <div
      className="absolute top-3 right-3 flex size-[26px] items-center justify-center rounded-full lg:right-auto lg:left-3"
      style={{ backgroundColor: ink }}
    >
      <Icon name="check" size={16} color={bg} strokeWidth={3} />
    </div>
  );
}

export function CategoryRow({
  category,
  selected,
  onPress,
  ringColor,
  bgColor,
}: {
  category: CategoryId;
  selected: boolean;
  onPress: () => void;
  ringColor: string;
  bgColor: string;
}) {
  const c = CATEGORIES[category];
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPress}
      className="relative flex min-h-[150px] w-full cursor-pointer overflow-hidden rounded-3xl text-left transition-transform active:scale-[0.99] lg:flex-col-reverse lg:items-center lg:py-3"
      style={{
        backgroundColor: c.color,
        border: `3px solid ${selected ? ringColor : "transparent"}`,
      }}
    >
      <div
        className="flex flex-1 flex-col justify-end gap-1.5 p-3.5 lg:w-full lg:justify-start lg:px-4 lg:py-1 lg:[&>div]:mt-auto"
      >
        <span className="font-display text-[21px] leading-[24px]" style={{ color: c.ink }}>
          {c.name}
        </span>
        <span className="text-[13px] leading-[18px]" style={{ color: c.ink }}>
          {c.short}
        </span>
        <DepthMeter category={category} />
      </div>
      <div className="h-28 w-[148px] shrink-0 self-end pr-1.5 pb-1 lg:h-[clamp(5rem,12dvh,7rem)] lg:w-full lg:pr-0">
        <Scene id={category} height="100%" />
      </div>
      {selected ? <Check ink={c.ink} bg={bgColor} /> : null}
    </button>
  );
}

export function CategoryTile({
  category,
  selected,
  onPress,
  ringColor,
  bgColor,
}: {
  category: CategoryId;
  selected: boolean;
  onPress: () => void;
  ringColor: string;
  bgColor: string;
}) {
  const c = CATEGORIES[category];
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onPress}
      className="relative flex h-[172px] w-full cursor-pointer lg:h-auto lg:min-h-48 lg:gap-3 lg:px-2 xl:py-4 2xl:px-4 flex-col justify-between overflow-hidden rounded-[22px] p-2.5 pb-3 text-left transition-transform active:scale-[0.98]"
      style={{
        backgroundColor: c.color,
        border: `3px solid ${selected ? ringColor : "transparent"}`,
      }}
    >
      <Scene id={category} height={86} />
      <div className="flex flex-col gap-1 px-0.5">
        <span className="font-display wrap-anywhere text-[16px] leading-[19px] lg:max-xl:text-[15px]" style={{ color: c.ink }}>
          {c.name}
        </span>
        <DepthMeter category={category} />
      </div>
      {selected ? <Check ink={c.ink} bg={bgColor} /> : null}
    </button>
  );
}

export function QuestionCard({
  category,
  text,
  counter,
  hint,
  sceneHeight = 90,
  className = "",
  style,
}: {
  category: CategoryId;
  text: string;
  counter?: string;
  hint?: string;
  sceneHeight?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const c = CATEGORIES[category];
  return (
    <div
      className={`flex flex-col justify-between gap-3 rounded-[28px] p-[22px] select-none ${className}`}
      style={{ backgroundColor: c.color, ...style }}
      aria-label={`${c.name}. ${text}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CategoryIcon category={category} color={c.ink} />
          <Text variant="label" color={c.ink}>
            {c.name}
          </Text>
        </div>
        {counter ? (
          <Text variant="label" color={c.ink} className="tabular-nums">
            {counter}
          </Text>
        ) : null}
      </div>
      {sceneHeight > 0 ? <Scene id={category} height={sceneHeight} /> : null}
      <p
        className="font-display overflow-y-auto break-words"
        style={{
          color: c.ink,
          fontSize: text.length > 140 ? "clamp(17px, 2.6vw, 21px)" : "clamp(20px, 3vw, 25px)",
          lineHeight: 1.25,
        }}
      >
        {text}
      </p>
      {hint ? (
        <Text variant="small" color={c.ink} style={{ opacity: 0.8 }}>
          {hint}
        </Text>
      ) : null}
    </div>
  );
}
