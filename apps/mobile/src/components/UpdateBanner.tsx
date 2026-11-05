import { usePathname } from "expo-router";
import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchLatestUpdate, restartApp, updatesActive } from "@/updates";
import { useColors } from "@/theme/ThemeProvider";
import { Button, Text } from "./ui";

/** Room for the tab bar, so the card sits just above it. */
const TAB_BAR_CLEARANCE = 84;

/**
 * Updates download quietly at launch and whenever the app comes back to the
 * foreground. Once one is ready, this card offers to restart into it now;
 * otherwise it applies on the next launch anyway. Never shown during a game.
 */
export function UpdateBanner() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const [deferred, setDeferred] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);

  useEffect(() => {
    if (!updatesActive) return;
    const check = () => {
      fetchLatestUpdate().catch((error) => console.warn("Update check failed", error));
    };
    const foreground = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => foreground.remove();
  }, []);

  const id = downloadedUpdate?.updateId ?? "pending";
  if (!isUpdatePending || deferred === id || pathname.startsWith("/room")) return null;
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + TAB_BAR_CLEARANCE }}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: c.card,
          borderRadius: 24,
          padding: 12,
          paddingLeft: 16,
          shadowColor: "#4A1024",
          shadowOpacity: 0.16,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="smallStrong">A new version is ready</Text>
          <Text variant="small" soft>
            Restart to use it now, or it applies next launch.
          </Text>
        </View>
        <Button small kind="ghost" title="Later" onPress={() => setDeferred(id)} />
        <Button small title="Restart" loading={restarting} onPress={() => {
            setRestarting(true);
            restartApp().catch(() => setRestarting(false));
          }} />
      </View>
    </Animated.View>
  );
}
