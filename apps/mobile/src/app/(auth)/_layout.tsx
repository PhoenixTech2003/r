import { Stack } from "expo-router";
import { useTheme } from "@/theme/ThemeProvider";

// Whenever someone is sent here (first launch, signing out), they start on Welcome.
export const unstable_settings = { initialRouteName: "welcome" };

export default function AuthLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
