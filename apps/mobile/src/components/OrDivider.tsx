import { View } from "react-native";
import { useColors } from "@/theme/ThemeProvider";
import { Text } from "./ui";

export function OrDivider({ label }: { label: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: c.rule }} />
      <Text variant="small" soft>
        {label}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: c.rule }} />
    </View>
  );
}
