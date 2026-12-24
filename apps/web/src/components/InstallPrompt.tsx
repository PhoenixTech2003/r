"use client";

import { useState, useSyncExternalStore } from "react";
import { installPromptStore, isIosSafariNeedingInstall, isStandalonePwa } from "@/lib/pwa";
import { useColors } from "@/theme/ThemeProvider";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { Button, Text } from "./ui";

const DISMISS_KEY = "r_install_banner_dismissed";
const noopSubscribe = () => () => {};
const dismissListeners = new Set<() => void>();

function subscribeDismiss(cb: () => void) {
  dismissListeners.add(cb);
  return () => dismissListeners.delete(cb);
}

function readDismissed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function IosInstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const c = useColors();
  return (
    <Sheet open={open} onClose={onClose}>
      <Text variant="title" style={{ fontSize: 26 }}>
        Install R on iPhone &amp; iPad
      </Text>
      <Text soft>
        Installing R to your Home Screen gives you fullscreen video rooms, faster launches, and push notifications for invites and mentions.
      </Text>
      <ol className="flex flex-col gap-3 rounded-2xl p-4" style={{ backgroundColor: c.card }}>
        <li className="flex items-start gap-3">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
            style={{ backgroundColor: c.primary, color: c.onPrimary }}
          >
            1
          </span>
          <div className="flex flex-1 flex-col gap-0.5">
            <Text variant="bodyStrong">Tap the Share button in Safari</Text>
            <Text variant="small" soft>
              Look for the square with an upward arrow at the bottom (or top on iPad) of Safari.
            </Text>
          </div>
        </li>
        <li className="flex items-start gap-3">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
            style={{ backgroundColor: c.primary, color: c.onPrimary }}
          >
            2
          </span>
          <div className="flex flex-1 flex-col gap-0.5">
            <Text variant="bodyStrong">Choose “Add to Home Screen”</Text>
            <Text variant="small" soft>
              Scroll down the share sheet if you don’t see it immediately, then tap Add.
            </Text>
          </div>
        </li>
        <li className="flex items-start gap-3">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
            style={{ backgroundColor: c.primary, color: c.onPrimary }}
          >
            3
          </span>
          <div className="flex flex-1 flex-col gap-0.5">
            <Text variant="bodyStrong">Open R from your Home Screen</Text>
            <Text variant="small" soft>
              Once opened from your Home Screen, you can enable notifications in You → Notifications.
            </Text>
          </div>
        </li>
      </ol>
      <Button title="Got it" onPress={onClose} />
    </Sheet>
  );
}

/**
 * Dismissible install banner shown on Home when running in a browser tab
 * (iOS Safari instructions on iOS; native install prompt on Chrome/Android/Edge).
 */
export function InstallBanner() {
  const c = useColors();
  const deferred = useSyncExternalStore(
    installPromptStore.subscribe,
    installPromptStore.getSnapshot,
    installPromptStore.getServerSnapshot,
  );
  const standalone = useSyncExternalStore(noopSubscribe, isStandalonePwa, () => true);
  const iosNeedsInstall = useSyncExternalStore(noopSubscribe, isIosSafariNeedingInstall, () => false);
  const dismissed = useSyncExternalStore(subscribeDismiss, readDismissed, () => true);
  const [guideOpen, setGuideOpen] = useState(false);

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    dismissListeners.forEach((l) => l());
  };

  if (standalone || dismissed) return null;
  if (!iosNeedsInstall && !deferred) return null;

  return (
    <>
      <div
        className="flex items-center gap-3 rounded-[22px] p-4"
        style={{ backgroundColor: c.card, border: `1px solid ${c.rule}` }}
      >
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: c.surface }}
        >
          <Icon name="share" size={20} color={c.text} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Text variant="smallStrong">Install R as an app</Text>
          <Text variant="small" soft>
            {iosNeedsInstall
              ? "Add to Home Screen for fullscreen rooms and push notifications."
              : "Quick access from your home screen and fullscreen video calls."}
          </Text>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            small
            title={iosNeedsInstall ? "How" : "Install"}
            onPress={() => {
              if (iosNeedsInstall) {
                setGuideOpen(true);
              } else {
                void installPromptStore.prompt();
              }
            }}
          />
          <button
            type="button"
            aria-label="Dismiss install banner"
            onClick={dismiss}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full"
          >
            <Icon name="close" size={16} color={c.textSoft} />
          </button>
        </div>
      </div>
      <IosInstallSheet open={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}
