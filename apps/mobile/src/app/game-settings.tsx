import { CATEGORIES, MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "@r/shared";
import { useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { DepthMeter, Scene } from "@/components/category";
import { Button, IconButton, Screen, Section, Text, Toggle, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { parseCategories, parseCount, type GameParams } from "@/lib/gameParams";

export default function GameSettings() {
  const params = useLocalSearchParams<GameParams>();
  const categories = parseCategories(params.categories);
  const first = categories[0] ?? "fun";
  const me = useQuery(api.profiles.me);
  const [count, setCount] = useState(parseCount(params.count));
  const [adult, setAdult] = useState(false);
  const cat = CATEGORIES[first];
  const title = params.mode === "custom" ? (params.name ?? "Custom mix") : cat.name;

  return (
    <Screen>
      <TopBar title="Game settings" onBack={() => router.back()} />
      <View style={{ backgroundColor: cat.color, borderRadius: 24, padding: 20, paddingRight: 12, paddingBottom: 12, flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text variant="label" color={cat.ink}>
            {params.mode === "custom" ? `Custom mix of ${categories.length}` : "Category"}
          </Text>
          <Text variant="title" color={cat.ink} style={{ fontSize: 26 }}>
            {title}
          </Text>
          {params.mode === "standard" ? <DepthMeter category={first} /> : null}
        </View>
        <Scene id={first} width={140} height={92} />
      </View>
      <Section>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View>
            <Text variant="bodyStrong">Number of questions</Text>
            <Text variant="small" soft>
              Up to {MAX_QUESTION_COUNT}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <IconButton name="minus" label="Fewer questions" onPress={() => setCount((n) => Math.max(MIN_QUESTION_COUNT, n - 1))} />
            <Text variant="title" style={{ minWidth: 36, textAlign: "center", fontVariant: ["tabular-nums"] }} accessibilityLiveRegion="polite">
              {count}
            </Text>
            <IconButton name="plus" label="More questions" onPress={() => setCount((n) => Math.min(MAX_QUESTION_COUNT, n + 1))} />
          </View>
        </View>
      </Section>
      <Section>
        <Toggle
          label="18+ mode"
          description={
            me?.adultModeOptIn
              ? "Everyone who joins needs 18+ mode on too. If someone doesn't, the game switches back to standard questions."
              : "Turn on 18+ mode in your settings first."
          }
          value={adult}
          disabled={!me?.adultModeOptIn}
          onChange={setAdult}
        />
      </Section>
      <Text variant="small" soft>
        You’ll control the deck. Swipe when everyone has talked a question through.
      </Text>
      <View style={{ marginTop: "auto", paddingBottom: 8 }}>
        <Button
          title="Choose who to invite"
          onPress={() =>
            router.push({
              pathname: "/invite-friends",
              params: { ...params, count: String(count), adult: adult ? "1" : "0" },
            })
          }
        />
      </View>
    </Screen>
  );
}
