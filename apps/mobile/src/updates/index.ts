import * as Updates from "expo-updates";
import { convex } from "@/lib/convex";

/**
 * OTA updates are on in release builds only. Development builds load code
 * from Metro, and `isEnabled` is false in Expo Go.
 */
export const updatesActive = Updates.isEnabled && !__DEV__;

/**
 * Looks for a newer update on this build's channel and downloads it. It's
 * applied on the next launch, or straight away with `restartApp()`.
 * Returns whether an update is now waiting.
 */
export async function fetchLatestUpdate() {
  if (!updatesActive) return false;
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) return false;
  const fetched = await Updates.fetchUpdateAsync();
  return fetched.isNew;
}

let restarting = false;
const listeners = new Set<() => void>();

/** For `useSyncExternalStore`: whether the app is shutting down to restart. */
export const restartStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => restarting,
};

/**
 * Restarts into the downloaded update. A reload keeps native sockets open, and
 * the restarted app would receive the old session's messages on its new socket
 * and crash, so the Convex socket is closed first. Before that the app tree is
 * swapped for a blank screen, since anything still rendering would touch the
 * closed client.
 */
export async function restartApp() {
  restarting = true;
  listeners.forEach((l) => l());
  await new Promise((resolve) => setTimeout(resolve, 100));
  await Promise.race([convex.close(), new Promise((resolve) => setTimeout(resolve, 1500))]);
  await Updates.reloadAsync();
}
