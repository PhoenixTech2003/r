import { fonts, type ThemeColors } from "@r/shared";
import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { useColors } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "./Icon";
import { DECK_BG, QUIET_BG } from "./illustrations";
import { SCENES } from "./scenes";

type Variant = "display" | "title" | "heading" | "body" | "bodyStrong" | "small" | "smallStrong" | "label";

const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32 },
  heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.bodySemibold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.bodySemibold, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bodySemibold, fontSize: 13, lineHeight: 18 },
};

export function Text({
  variant = "body",
  soft,
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; soft?: boolean; color?: string }) {
  const c = useColors();
  return (
    <RNText
      {...rest}
      style={[VARIANTS[variant], { color: color ?? (soft ? c.textSoft : c.text) }, style]}
    />
  );
}

export function Screen({
  children,
  style,
  edges = ["top", "bottom"],
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  edges?: ("top" | "bottom" | "left" | "right")[];
}) {
  const c = useColors();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[{ flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 20 }, style]}>{children}</View>
    </SafeAreaView>
  );
}

type ButtonKind = "primary" | "secondary" | "outline" | "danger" | "ghost";

function buttonColors(kind: ButtonKind, c: ThemeColors) {
  switch (kind) {
    case "primary":
      return { bg: c.primary, fg: c.onPrimary, border: "transparent" };
    case "secondary":
      return { bg: c.surface, fg: c.text, border: "transparent" };
    case "outline":
      return { bg: "transparent", fg: c.text, border: c.text };
    case "danger":
      return { bg: c.accent, fg: "#FFFFFF", border: "transparent" };
    case "ghost":
      return { bg: "transparent", fg: c.textSoft, border: "transparent" };
  }
}

export function Button({
  title,
  onPress,
  kind = "primary",
  icon,
  leading,
  loading,
  disabled,
  small,
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  /** Drawn where the icon goes, for things like brand logos. */
  leading?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const { bg, fg, border } = buttonColors(kind, c);
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        {
          height: small ? 44 : 54,
          paddingHorizontal: small ? 18 : 22,
          borderRadius: 27,
          backgroundColor: bg,
          borderWidth: kind === "outline" ? 1.5 : 0,
          borderColor: border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          opacity: off ? 0.55 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={20} color={fg} /> : leading}
      <Text variant={small ? "smallStrong" : "bodyStrong"} color={fg}>
        {title}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  name,
  label,
  onPress,
  size = 44,
  bg,
  color,
  badge,
}: {
  name: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  bg?: string;
  color?: string;
  badge?: number;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg ?? c.surface,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={name} color={color ?? c.text} />
      {badge ? (
        <View
          style={{
            position: "absolute",
            top: -2,
            right: -2,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: c.highlight,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 4,
          }}
        >
          <Text variant="label" color="#4A1024" style={{ fontSize: 11, lineHeight: 14 }}>
            {badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const AVATAR_COLORS = ["#B7A3DD", "#A9C7A4", "#F2C46D", "#8FA8D8", "#8CC5C0", "#D9B99B", "#E8707F", "#F4D3D6"];

export function avatarColor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}

export function Avatar({
  id,
  name,
  url,
  size = 44,
  dot,
}: {
  id: string;
  name: string;
  url?: string | null;
  size?: number;
  dot?: string | null;
}) {
  const c = useColors();
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={name}>
      {url ? (
        <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: avatarColor(id),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <RNText style={{ fontFamily: fonts.display, fontSize: size * 0.45, color: "#4A1024" }}>
            {name.slice(0, 1).toUpperCase()}
          </RNText>
        </View>
      )}
      {dot ? (
        <View
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: Math.max(12, size / 4),
            height: Math.max(12, size / 4),
            borderRadius: 99,
            backgroundColor: dot,
            borderWidth: 2.5,
            borderColor: c.bg,
          }}
        />
      ) : null}
    </View>
  );
}

export function Field({
  label,
  helper,
  error,
  ...input
}: TextInputProps & { label: string; helper?: string; error?: string | null }) {
  const c = useColors();
  const secret = !!input.secureTextEntry;
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text variant="smallStrong">{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.textSoft}
          {...input}
          secureTextEntry={secret && !revealed}
          style={{
            height: 52,
            borderRadius: 16,
            borderWidth: 1.5,
            borderColor: error ? c.accent : c.rule,
            backgroundColor: c.card,
            paddingHorizontal: 16,
            paddingRight: secret ? 52 : 16,
            fontFamily: fonts.body,
            fontSize: 16,
            color: c.text,
          }}
        />
        {secret ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Hide password" : "Show password"}
            onPress={() => setRevealed((r) => !r)}
            style={{ position: "absolute", right: 4, top: 4, width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Icon name={revealed ? "eyeOff" : "eye"} size={20} color={c.textSoft} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="small" color={c.accent}>
          {error}
        </Text>
      ) : helper ? (
        <Text variant="small" soft>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

export function Toggle({
  label,
  description,
  value,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={label}
      onPress={disabled ? undefined : () => onChange(!value)}
      style={{ flexDirection: "row", alignItems: "center", gap: 16, opacity: disabled ? 0.55 : 1, minHeight: 44 }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" style={{ fontFamily: fonts.bodyMedium }}>
          {label}
        </Text>
        {description ? (
          <Text variant="small" soft>
            {description}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          width: 50,
          height: 30,
          borderRadius: 15,
          backgroundColor: value ? c.accent : c.trackOff,
          justifyContent: "center",
          paddingHorizontal: 2,
        }}
      >
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: "#FFFFFF",
            alignSelf: value ? "flex-end" : "flex-start",
          }}
        />
      </View>
    </Pressable>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", gap: 4, backgroundColor: c.surface, borderRadius: 26, padding: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 22,
              backgroundColor: on ? c.primary : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text variant="smallStrong" color={on ? c.onPrimary : c.text}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.card, borderRadius: 22, padding: 18, gap: 14 }}>
      {title ? <Text variant="bodyStrong">{title}</Text> : null}
      {children}
    </View>
  );
}

export function TopBar({ title, onBack, right }: { title?: string; onBack: () => void; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <IconButton name="back" label="Back" onPress={onBack} />
      {title ? <Text variant="bodyStrong">{title}</Text> : <View />}
      {right ?? <View style={{ width: 44 }} />}
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg }}>
      <ActivityIndicator color={c.text} />
    </View>
  );
}

const SCENE_BG = { quiet: QUIET_BG, deck: DECK_BG } as const;
const INK = "#4A1024";

/**
 * What a list says when it has nothing in it. With a `scene` it becomes an
 * illustrated card, for the empty states people see most.
 */
export function EmptyState({
  title,
  body,
  action,
  scene,
  cta,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  scene?: keyof typeof SCENE_BG;
  cta?: { label: string; onPress: () => void };
}) {
  if (scene) {
    return (
      <View style={{ backgroundColor: SCENE_BG[scene], borderRadius: 24, overflow: "hidden", padding: 18, paddingTop: 12, gap: 6 }}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginBottom: 4 }}>
          <SvgXml xml={SCENES[scene]} width="100%" height={128} preserveAspectRatio="xMidYMax meet" />
        </View>
        <Text variant="heading" color={INK}>
          {title}
        </Text>
        <Text color={INK} style={{ opacity: 0.85 }}>
          {body}
        </Text>
        {cta ? (
          <Pressable
            accessibilityRole="button"
            onPress={cta.onPress}
            style={({ pressed }) => ({
              alignSelf: "flex-start",
              marginTop: 8,
              height: 44,
              paddingHorizontal: 18,
              borderRadius: 22,
              backgroundColor: INK,
              justifyContent: "center",
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text variant="smallStrong" color="#FBEDEC">
              {cta.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }
  return (
    <View style={{ alignItems: "center", gap: 8, paddingVertical: 24 }}>
      <Text variant="heading" style={{ textAlign: "center" }}>
        {title}
      </Text>
      <Text soft style={{ textAlign: "center" }}>
        {body}
      </Text>
      {action}
    </View>
  );
}
