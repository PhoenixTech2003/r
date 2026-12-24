"use client";

import { darkTheme, lightTheme, type ThemeColors } from "@r/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

export type Appearance = "system" | "light" | "dark";

type ThemeContextValue = {
  colors: ThemeColors;
  isDark: boolean;
  appearance: Appearance;
  setAppearance: (a: Appearance) => void;
};

const KEY = "r_appearance";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function subscribeSystemDark(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getSystemDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const appearanceListeners = new Set<() => void>();

function subscribeAppearance(cb: () => void) {
  appearanceListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    appearanceListeners.delete(cb);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

function readStoredAppearance(): Appearance {
  if (typeof window === "undefined") return "system";
  try {
    const v = window.localStorage.getItem(KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    // ignore storage errors
  }
  return "system";
}

function syncThemeMeta(bg: string, dark: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.backgroundColor = bg;
  document.body.style.backgroundColor = bg;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = bg;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemDark = useSyncExternalStore(subscribeSystemDark, getSystemDark, () => false);
  const appearance = useSyncExternalStore<Appearance>(subscribeAppearance, readStoredAppearance, () => "system");

  const setAppearance = useCallback((a: Appearance) => {
    try {
      window.localStorage.setItem(KEY, a);
    } catch {
      // ignore storage errors
    }
    appearanceListeners.forEach((l) => l());
  }, []);

  const isDark = appearance === "system" ? systemDark : appearance === "dark";
  const colors = isDark ? darkTheme : lightTheme;

  useEffect(() => {
    syncThemeMeta(colors.bg, isDark);
  }, [colors.bg, isDark]);

  const value = useMemo(
    () => ({ colors, isDark, appearance, setAppearance }),
    [colors, isDark, appearance, setAppearance],
  );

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
  const { colors, isDark } = useTheme();
  useEffect(() => {
    syncThemeMeta(darkTheme.bg, true);
    return () => {
      syncThemeMeta(colors.bg, isDark);
    };
  }, [colors.bg, isDark]);

  return <RoomThemeContext.Provider value={true}>{children}</RoomThemeContext.Provider>;
}

/** Colors for the current screen: night colors inside a room, the app theme elsewhere. */
export function useColors(): ThemeColors {
  const inRoom = useContext(RoomThemeContext);
  const { colors } = useTheme();
  return inRoom ? darkTheme : colors;
}
