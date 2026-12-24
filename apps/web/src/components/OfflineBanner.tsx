"use client";

import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useColors } from "@/theme/ThemeProvider";
import { Text } from "./ui";

export function OfflineBanner() {
  const online = useOnlineStatus();
  const c = useColors();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-40 w-full px-4 py-2 text-center safe-top"
      style={{ backgroundColor: c.accent }}
    >
      <Text variant="smallStrong" color="#FFFFFF">
        You’re offline. Live rooms and updates will resume when you reconnect.
      </Text>
    </div>
  );
}
