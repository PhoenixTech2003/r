import Svg, { Path } from "react-native-svg";

const PATHS = {
  back: "M15 18l-6-6 6-6",
  next: "M9 6l6 6-6 6",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5 11a7 7 0 0 0 14 0 M12 18v3",
  micOff: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5 11a7 7 0 0 0 14 0 M12 18v3 M3 3l18 18",
  cam: "M3 7h12v10H3z M15 10l6-3v10l-6-3",
  camOff: "M3 7h12v10H3z M15 10l6-3v10l-6-3 M3 3l18 18",
  flip: "M4 8h12l-3-3 M20 16H8l3 3",
  chat: "M4 5h16v11H9l-5 4z",
  deck: "M8 3h11v15H8z M5 6v15h11",
  end: "M3 15c5-4.5 13-4.5 18 0l-2.5 3-3.5-1v-2.5a12 12 0 0 0-6 0V17l-3.5 1z",
  search: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14z M20 20l-4-4",
  check: "M5 12l5 5 9-10",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21c0-4 3-6 7-6s7 2 7 6 M16 3.5a4 4 0 0 1 0 7.5 M18 15c2 1 4 3 4 6",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z M10 21h4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6",
  share: "M12 3v13 M7 8l5-5 5 5 M5 14v7h14v-7",
  close: "M6 6l12 12 M18 6L6 18",
  more: "M5 12h.01 M12 12h.01 M19 12h.01",
  camera: "M4 8h4l2-3h4l2 3h4v11H4z M12 11a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  send: "M4 12l16-8-6 16-2-7z",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  eyeOff: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z M3 3l18 18",
  calendar: "M4 6h16v15H4z M4 10h16 M8 3v5 M16 3v5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 22,
  color,
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={PATHS[name]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const CATEGORY_PATHS = {
  fun: "M4 4h16v16H4z M8.5 8.5h.01 M15.5 15.5h.01 M12 12h.01 M15.5 8.5h.01 M8.5 15.5h.01",
  memories: "M4 3h16v18H4z M4 16h16 M7 13l3.5-4 3 3 2-2 2.5 3",
  know: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M8.5 14.5c1.8 2 5.2 2 7 0 M9 9.5h.01 M15 9.5h.01",
  love: "M12 20s-7-4.5-9-9a4.5 4.5 0 0 1 9-3 4.5 4.5 0 0 1 9 3c-2 4.5-9 9-9 9z",
  dreams: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z M18 3v4 M16 5h4",
  values: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M15.5 8.5l-2 5-5 2 2-5z",
  communication: "M3 5h12v8H8l-5 3z M9 16v1h7l5 3V10h-4",
  romance:
    "M12 21c-4 0-6.5-2.8-6.5-6.3C5.5 10 12 3 12 3s6.5 7 6.5 11.7c0 3.5-2.5 6.3-6.5 6.3z M12 21c-1.8 0-3-1.3-3-3 0-2 3-5 3-5s3 3 3 5c0 1.7-1.2 3-3 3z",
} as const;

export function CategoryIcon({
  category,
  size = 20,
  color,
}: {
  category: keyof typeof CATEGORY_PATHS;
  size?: number;
  color: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no">
      <Path d={CATEGORY_PATHS[category]} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
