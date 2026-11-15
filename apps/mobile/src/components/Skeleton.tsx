import { useEffect } from "react";
import { View, type DimensionValue, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useColors } from "@/theme/ThemeProvider";

/** A placeholder block that gently pulses while data loads. */
export function Skeleton({ width = "100%", height = 14, radius = 7, style }: { width?: DimensionValue; height?: number; radius?: number; style?: ViewStyle }) {
  const c = useColors();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!reduceMotion) opacity.value = withRepeat(withTiming(0.45, { duration: 800 }), -1, true);
  }, [opacity, reduceMotion]);
  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: c.surface }, pulse, style]} />;
}

/** Placeholder for a list of people or games: a circle or bar, then two lines. */
export function SkeletonRows({ count = 3, leading = "avatar" }: { count?: number; leading?: "avatar" | "bar" }) {
  const c = useColors();
  return (
    <View accessibilityLabel="Loading" accessible>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 10,
            borderBottomWidth: leading === "avatar" ? 1 : 0,
            borderBottomColor: c.rule,
          }}
        >
          {leading === "avatar" ? <Skeleton width={46} height={46} radius={23} /> : <Skeleton width={12} height={42} radius={6} />}
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width={`${55 - ((i * 13) % 25)}%`} height={15} />
            <Skeleton width={`${35 + ((i * 17) % 20)}%`} height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Placeholder chat bubbles, alternating sides. */
export function SkeletonMessages({ count = 3 }: { count?: number }) {
  return (
    <View accessibilityLabel="Loading messages" accessible style={{ gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} width={`${45 + ((i * 19) % 30)}%`} height={38} radius={16} style={{ alignSelf: i % 2 ? "flex-end" : "flex-start" }} />
      ))}
    </View>
  );
}
