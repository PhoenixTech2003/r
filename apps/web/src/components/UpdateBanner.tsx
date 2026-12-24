"use client";

import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { applySwUpdate, swStore } from "@/lib/pwa";
import { useColors } from "@/theme/ThemeProvider";
import { Button, Text } from "./ui";

/**
 * Shown when a newer Service Worker version is waiting to activate.
 * Suppressed during live game rooms so calls are never interrupted.
 */
export function UpdateBanner() {
  const c = useColors();
  const pathname = usePathname();
  const sw = useSyncExternalStore(swStore.subscribe, swStore.getSnapshot, swStore.getServerSnapshot);
  const [deferredKey, setDeferredKey] = useState<number | null>(null);
  const [reloading, setReloading] = useState(false);

  if (!sw.updateReady || deferredKey === sw.updateKey || pathname?.startsWith("/room")) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="r-slide-up fixed right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] left-4 z-30 mx-auto max-w-lg"
    >
      <div
        className="flex items-center gap-2.5 rounded-3xl p-3 pl-4 shadow-xl"
        style={{ backgroundColor: c.card, border: `1px solid ${c.rule}` }}
      >
        <div className="flex flex-1 flex-col gap-0.5">
          <Text variant="smallStrong">A new version is ready</Text>
          <Text variant="small" soft>
            Reload to use it now.
          </Text>
        </div>
        <Button small kind="ghost" title="Later" onPress={() => setDeferredKey(sw.updateKey)} />
        <Button
          small
          title="Reload"
          loading={reloading}
          onPress={() => {
            setReloading(true);
            applySwUpdate();
          }}
        />
      </div>
    </div>
  );
}
