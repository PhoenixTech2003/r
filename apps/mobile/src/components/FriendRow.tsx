import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useColors } from "@/theme/ThemeProvider";
import { Avatar, Text } from "./ui";

export function FriendRow({
  id,
  name,
  subtitle,
  avatarUrl,
  dot,
  right,
  onPress,
}: {
  id: string;
  name: string;
  subtitle: string;
  avatarUrl?: string | null;
  dot?: string | null;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.rule }}
    >
      <Avatar id={id} name={name} url={avatarUrl} size={46} dot={dot} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{name}</Text>
        <Text variant="small" soft>
          {subtitle}
        </Text>
      </View>
      {right}
    </Pressable>
  );
}
