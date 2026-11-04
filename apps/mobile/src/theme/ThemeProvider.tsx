import { darkTheme, lightTheme, type ThemeColors } from "@r/shared";
import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";

export type Appearance = "system" | "light" | "dark";

type ThemeContextValue = {
  colors: ThemeColors;
  isDark: boolean;
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
};

const KEY = "appearance";
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance>("system");

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((v) => {
        if (v === "light" || v === "dark" || v === "system") setAppearanceState(v);
      })
      .catch(() => {});
  }, []);

  const setAppearance = useCallback((a: Appearance) => {
    setAppearanceState(a);
    SecureStore.setItemAsync(KEY, a).catch(() => {});
  }, []);

  const value = useMemo(() => {
    const isDark = appearance === "system" ? system === "dark" : appearance === "dark";
    return { colors: isDark ? darkTheme : lightTheme, isDark, appearance, setAppearance };
  }, [appearance, system, setAppearance]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/** Game rooms are always dark, whatever the app's appearance. */
const RoomThemeContext = createContext(false);
export function RoomTheme({ children }: { children: ReactNode }) {
  return <RoomThemeContext.Provider value={true}>{children}</RoomThemeContext.Provider>;
}

/** Colors for the current screen: night colors inside a room, the app theme elsewhere. */
export function useColors(): ThemeColors {
  const inRoom = useContext(RoomThemeContext);
  const { colors } = useTheme();
  return inRoom ? darkTheme : colors;
}
