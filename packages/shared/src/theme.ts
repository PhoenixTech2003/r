export const palette = {
  peony: "#FBEDEC",
  blush: "#F4D3D6",
  oxblood: "#4A1024",
  inkSoft: "#7A4A5A",
  rosewood: "#D6455F",
  lilac: "#B7A3DD",
  candle: "#F2C46D",
  wine: "#7A1734",
  night: "#1E0D16",
  velvet: "#331A27",
  moonlit: "#F6DDE2",
  moonSoft: "#C9A9B4",
} as const;

export type ThemeColors = {
  bg: string;
  surface: string;
  card: string;
  text: string;
  textSoft: string;
  rule: string;
  primary: string;
  onPrimary: string;
  accent: string;
  highlight: string;
  presence: string;
  feature: string;
  onFeature: string;
  trackOff: string;
};

export const lightTheme: ThemeColors = {
  bg: palette.peony,
  surface: palette.blush,
  card: "#FFFFFF",
  text: palette.oxblood,
  textSoft: palette.inkSoft,
  rule: "#E9C3C8",
  primary: palette.oxblood,
  onPrimary: palette.peony,
  accent: palette.rosewood,
  highlight: palette.candle,
  presence: palette.lilac,
  feature: palette.oxblood,
  onFeature: palette.peony,
  trackOff: "#D9B3B9",
};

/** Dark theme. Game rooms always use this, whatever the phone's setting. */
export const darkTheme: ThemeColors = {
  bg: palette.night,
  surface: palette.velvet,
  card: "#2A1520",
  text: palette.moonlit,
  textSoft: palette.moonSoft,
  rule: "#4A2A38",
  primary: palette.moonlit,
  onPrimary: palette.night,
  accent: palette.rosewood,
  highlight: palette.candle,
  presence: palette.lilac,
  feature: palette.wine,
  onFeature: palette.moonlit,
  trackOff: "#5A3A48",
};

export const fonts = {
  display: "Gloock_400Regular",
  body: "Figtree_400Regular",
  bodyMedium: "Figtree_500Medium",
  bodySemibold: "Figtree_600SemiBold",
  bodyBold: "Figtree_700Bold",
} as const;
