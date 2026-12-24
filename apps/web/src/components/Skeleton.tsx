"use client";

import type { CSSProperties } from "react";
import { useColors } from "@/theme/ThemeProvider";

export function Skeleton({
  width = "100%",
  height = 16,
  radius = 10,
  style,
}: {
  width?: number | string;
  height?: number;
  radius?: number;
  style?: CSSProperties;
}) {
  const c = useColors();
  return (
    <div
      aria-hidden="true"
      className="r-skeleton shrink-0"
      style={{
        width,
        height,
        borderRadius: radius,
        backgroundColor: c.surface,
        ...style,
      }}
    />
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  const c = useColors();
  return (
    <div className="flex flex-col" aria-label="Loading" role="status">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="flex min-h-[66px] items-center gap-3 py-2.5"
          style={{ borderBottom: `1px solid ${c.rule}` }}
        >
          <Skeleton width={46} height={46} radius={23} />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton width="52%" height={15} />
            <Skeleton width="34%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonMessages() {
  return (
    <div className="flex flex-col gap-3" aria-label="Loading messages" role="status">
      <Skeleton width="68%" height={42} radius={16} />
      <div className="self-end">
        <Skeleton width={160} height={42} radius={16} />
      </div>
      <Skeleton width="54%" height={42} radius={16} />
    </div>
  );
}
