import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from "@expo-google-fonts/figtree";
import { Gloock_400Regular } from "@expo-google-fonts/gloock";
import { useConvexAuth, useQuery } from "convex/react";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { UpdateBanner } from "@/components/UpdateBanner";
import { SignedInServices } from "@/hooks/SignedInServices";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { convex } from "@/lib/convex";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Gloock_400Regular,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <ConvexBetterAuthProvider client={convex} authClient={authClient}>
          <RootNavigator />
        </ConvexBetterAuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const profile = useQuery(api.profiles.me, isAuthenticated ? {} : "skip");
  const { colors, isDark } = useTheme();
  const ready = !isLoading && (!isAuthenticated || profile !== undefined);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;

  const hasProfile = isAuthenticated && !!profile;
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      {hasProfile ? <SignedInServices profileId={profile._id} /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={isAuthenticated && !profile}>
          <Stack.Screen name="profile-setup" />
        </Stack.Protected>
        <Stack.Protected guard={hasProfile}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="new-game" />
          <Stack.Screen name="custom-mix" />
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
    </>
  );
}
