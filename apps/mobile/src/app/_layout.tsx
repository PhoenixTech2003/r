import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from "@expo-google-fonts/figtree";
import { Gloock_400Regular } from "@expo-google-fonts/gloock";
import { useConvexAuth, useQuery } from "convex/react";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationTheme, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DialogHost } from "@/components/Dialog";
import { Button, Text } from "@/components/ui";
import { UpdateBanner } from "@/components/UpdateBanner";
import { SignedInServices } from "@/hooks/SignedInServices";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { convex } from "@/lib/convex";
import { ThemeProvider, useColors, useTheme } from "@/theme/ThemeProvider";
import { restartApp, restartStore } from "@/updates";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Gloock_400Regular,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });
  const restarting = useSyncExternalStore(restartStore.subscribe, restartStore.get);
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        {restarting ? (
          <Blank />
        ) : (
          <ConvexBetterAuthProvider client={convex} authClient={authClient}>
            <RootNavigator />
          </ConvexBetterAuthProvider>
        )}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Catches anything that throws while rendering, so a bad screen shows this
 * instead of closing the app (and, right after an update, instead of tripping
 * the update's crash recovery).
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    console.error("Render error", error);
  }, [error]);
  return (
    <ThemeProvider>
      <Crashed retry={retry} />
    </ThemeProvider>
  );
}

function Crashed({ retry }: { retry: () => Promise<void> }) {
  const c = useColors();
  const [restarting, setRestarting] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center", padding: 24, gap: 16 }}>
      <Text variant="title">Something went wrong</Text>
      <Text soft>This screen hit an error. Try it again, or restart the app.</Text>
      <View style={{ gap: 10 }}>
        <Button title="Try again" onPress={() => void retry()} />
        <Button
          kind="ghost"
          title="Restart app"
          loading={restarting}
          onPress={() => {
            setRestarting(true);
            restartApp().catch(() => setRestarting(false));
          }}
        />
      </View>
    </View>
  );
}

/** Shown for the moment between closing the connection and restarting. */
function Blank() {
  return <View style={{ flex: 1, backgroundColor: useColors().bg }} />;
}

function RootNavigator() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const profile = useQuery(api.profiles.me, isAuthenticated ? {} : "skip");
  const { colors, isDark } = useTheme();
  const ready = !isLoading && (!isAuthenticated || profile !== undefined);
  // Keep showing the last settled screens while auth or the profile reloads
  // (right after signing up or in, say). Unmounting the navigator for that
  // moment is what flashed a blank screen.
  const [settled, setSettled] = useState<{ isAuthenticated: boolean; profile: typeof profile } | null>(null);
  if (ready && (settled?.isAuthenticated !== isAuthenticated || settled.profile !== profile)) {
    setSettled({ isAuthenticated, profile });
  }

  // Everything behind the screens (the window, navigator, transitions) takes the
  // theme's background, so nothing flashes white while a screen mounts.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);
  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.bg, card: colors.bg } };
  }, [isDark, colors.bg]);
  useEffect(() => {
    if (settled) SplashScreen.hideAsync().catch(() => {});
  }, [settled]);
  if (!settled) return null;

  const hasProfile = settled.isAuthenticated && !!settled.profile;
  return (
    <NavigationTheme value={navigationTheme}>
      <StatusBar style={isDark ? "light" : "dark"} />
      {settled.profile ? <SignedInServices profileId={settled.profile._id} /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!settled.isAuthenticated}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={settled.isAuthenticated && !settled.profile}>
          <Stack.Screen name="profile-setup" />
        </Stack.Protected>
        <Stack.Protected guard={hasProfile}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="new-game" />
          <Stack.Screen name="new-cards" />
          <Stack.Screen name="custom-mix" />
          <Stack.Screen name="new-puzzle" />
          <Stack.Screen name="game-settings" />
          <Stack.Screen name="invite-friends" />
          <Stack.Screen name="add-friend" />
          <Stack.Screen name="friend/[id]" />
          <Stack.Screen name="history" />
          <Stack.Screen name="blocked" />
          <Stack.Screen name="room/[id]" options={{ gestureEnabled: false, contentStyle: { backgroundColor: "#1E0D16" } }} />
        </Stack.Protected>
      </Stack>
      <UpdateBanner />
      <DialogHost />
    </NavigationTheme>
  );
}
