import { CATEGORIES } from "@r/shared";
import { useQuery } from "convex/react";
import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { SkeletonRows } from "@/components/Skeleton";
import { EmptyState, Screen, Text, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { relativeDay } from "@/lib/dates";
import { plural } from "@/lib/plural";

export default function History() {
  const history = useQuery(api.rooms.history);
  return (
    <Screen>
      <TopBar title="Game history" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ gap: 14 }}>
        {history === undefined ? <SkeletonRows count={5} leading="bar" /> : null}
        {history?.length === 0 ? (
          <EmptyState
            scene="deck"
            title="No games yet"
            body="Every game you finish lands here, with the questions you talked through."
            cta={{ label: "Start a game", onPress: () => router.push("/new-game") }}
          />
        ) : null}
        {(history ?? []).map((g) => (
          <Pressable
            key={g.roomId}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/room/[id]", params: { id: g.roomId } })}
            style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <View style={{ width: 12, height: 44, borderRadius: 6, backgroundColor: CATEGORIES[g.categories[0] ?? "fun"].color }} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">
                {g.title}
                {g.with.length ? ` with ${g.with.join(", ")}` : ""}
              </Text>
              <Text variant="small" soft>
                {g.questionsPlayed} of {plural(g.questionLimit, "question")}, {relativeDay(g.endedAt)}, {Math.max(1, Math.round((g.endedAt - g.startedAt) / 60000))} min
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}
