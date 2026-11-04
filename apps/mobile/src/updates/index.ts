import * as Updates from "expo-updates";

/**
 * OTA updates are on in release builds only. Development builds load code
 * from Metro, and `isEnabled` is false in Expo Go.
 */
export const updatesActive = Updates.isEnabled && !__DEV__;

/**
 * Looks for a newer update on this build's channel and downloads it. It's
 * applied on the next launch, or straight away with `Updates.reloadAsync()`.
 * Returns whether an update is now waiting.
 */
export async function fetchLatestUpdate() {
  if (!updatesActive) return false;
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) return false;
  const fetched = await Updates.fetchUpdateAsync();
  return fetched.isNew;
}
