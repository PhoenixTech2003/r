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

/**
 * Restarts into the downloaded update. The Convex socket is closed first: a
 * reload keeps native sockets open, and the restarted app would otherwise
 * receive the old session's messages on its new socket and crash.
 */
export async function restartApp() {
  await Promise.race([convex.close(), new Promise((resolve) => setTimeout(resolve, 1500))]);
  await Updates.reloadAsync();
}
