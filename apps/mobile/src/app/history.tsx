import { CATEGORIES } from "@r/shared";
import { useQuery } from "convex/react";
import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { EmptyState, Screen, Text, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { relativeDay } from "@/lib/dates";

export default function History() {
  const history = useQuery(api.rooms.history);
  return (
    <Screen>
      <TopBar title="Game history" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ gap: 14 }}>
        {history?.length === 0 ? <EmptyState title="No games yet" body="Finished games show up here." /> : null}
        {(history ?? []).map((g) => (
          <View key={g.roomId} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 12, height: 44, borderRadius: 6, backgroundColor: CATEGORIES[g.categories[0] ?? "fun"].color }} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">
                {g.title}
                {g.with.length ? ` with ${g.with.join(", ")}` : ""}
              </Text>
              <Text variant="small" soft>
                {g.questionsPlayed} of {g.questionLimit} questions, {relativeDay(g.endedAt)}, {Math.max(1, Math.round((g.endedAt - g.startedAt) / 60000))} min
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}
