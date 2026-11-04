import { CATEGORY_IDS, type CategoryId } from "@r/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { CategoryRow } from "@/components/category";
import { Button, Screen, Segmented, TopBar } from "@/components/ui";
import { useColors } from "@/theme/ThemeProvider";

export default function NewGame() {
  const c = useColors();
  const [picked, setPicked] = useState<CategoryId | null>(null);
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const carry = invite ? { invite } : {};
  return (
    <Screen>
      <TopBar title="New game" onBack={() => router.back()} />
      <Segmented
        value="standard"
        onChange={(v) => v === "custom" && router.replace({ pathname: "/custom-mix", params: carry })}
        options={[
          { value: "standard", label: "One category" },
          { value: "custom", label: "Custom mix" },
        ]}
      />
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
        {CATEGORY_IDS.map((id) => (
          <CategoryRow key={id} category={id} selected={picked === id} onPress={() => setPicked(id)} ringColor={c.text} bgColor={c.bg} />
        ))}
      </ScrollView>
      <View style={{ paddingBottom: 8 }}>
        <Button
          title="Next"
          disabled={!picked}
          onPress={() => picked && router.push({ pathname: "/game-settings", params: { mode: "standard", categories: picked, ...carry } })}
        />
      </View>
    </Screen>
  );
}
