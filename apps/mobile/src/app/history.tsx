import { CATEGORIES, fonts } from "@r/shared";
import { usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, SectionList, View } from "react-native";
import { Scene } from "@/components/category";
import { Skeleton } from "@/components/Skeleton";
import { Avatar, EmptyState, Screen, Text, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { monthYear, relativeDay } from "@/lib/dates";
import { useColors } from "@/theme/ThemeProvider";

type Game = FunctionReturnType<typeof api.rooms.historyPage>["page"][number];
type Stats = FunctionReturnType<typeof api.rooms.historyStats>;

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 34, fontVariant: ["tabular-nums"] }} color={color}>
        {value}
      </Text>
      <Text variant="small" color={color} style={{ opacity: 0.8 }}>
        {label}
      </Text>
    </View>
  );
}

function Summary({ stats: { games, questions, people } }: { stats: Stats }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.feature, borderRadius: 28, padding: 20, gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        <Text variant="title" color={c.onFeature} style={{ flex: 1, fontSize: 24, lineHeight: 28 }}>
          Every conversation so far
        </Text>
        <Scene id="start" width={110} height={70} />
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Stat value={games} label={games === 1 ? "game" : "games"} color={c.onFeature} />
        <Stat value={questions} label={questions === 1 ? "question" : "questions"} color={c.onFeature} />
        <Stat value={people} label={people === 1 ? "person" : "people"} color={c.onFeature} />
      </View>
    </View>
  );
}

function GameRow({ game }: { game: Game }) {
  const c = useColors();
  const first = game.categories[0] ?? "fun";
  const cat = CATEGORIES[first];
  const minutes = Math.max(1, Math.round((game.endedAt - game.startedAt) / 60000));
  const names = game.people.map((p) => p.name);
  const progress = game.questionLimit ? Math.min(1, game.questionsPlayed / game.questionLimit) : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.title}${names.length ? ` with ${names.join(" and ")}` : ""}, ${game.questionsPlayed} of ${game.questionLimit} questions, ${relativeDay(game.endedAt)}`}
      onPress={() => router.push({ pathname: "/room/[id]", params: { id: game.roomId } })}
      style={({ pressed }) => ({
        flexDirection: "row",
        backgroundColor: c.card,
        borderRadius: 22,
        overflow: "hidden",
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View style={{ width: 104, backgroundColor: cat.color, justifyContent: "flex-end", paddingBottom: 6 }}>
        <Scene id={first} width={104} height={74} />
        {game.categories.length > 1 ? (
          <View style={{ position: "absolute", top: 10, left: 10, flexDirection: "row", gap: 3 }}>
            {game.categories.slice(0, 4).map((id) => (
              <View key={id} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: CATEGORIES[id].color, borderWidth: 1.5, borderColor: cat.ink }} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, padding: 14, gap: 8 }}>
        <View style={{ gap: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.display, fontSize: 18, lineHeight: 22 }}>
              {game.title}
            </Text>
            <Text variant="label" soft style={{ fontSize: 12 }}>
              {relativeDay(game.endedAt)}
            </Text>
          </View>
          <Text variant="small" soft numberOfLines={1}>
            {names.length ? `with ${names.join(" and ")}` : "Just you"}, {minutes} min
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {game.people.length ? (
            <View style={{ flexDirection: "row" }}>
              {game.people.slice(0, 3).map((p, i) => (
                <View key={p._id} style={{ marginLeft: i ? -8 : 0, borderRadius: 14, borderWidth: 2, borderColor: c.card }}>
                  <Avatar id={p._id} name={p.name} url={p.avatarUrl} size={24} />
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ flex: 1, gap: 3 }}>
            <View style={{ height: 5, borderRadius: 3, backgroundColor: c.surface }}>
              <View style={{ height: 5, borderRadius: 3, backgroundColor: c.accent, width: `${progress * 100}%` }} />
            </View>
            <Text variant="label" soft style={{ fontSize: 12 }}>
              {game.questionsPlayed} of {game.questionLimit} questions
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export default function History() {
  const c = useColors();
  const stats = useQuery(api.rooms.historyStats);
  const { results, status, loadMore } = usePaginatedQuery(api.rooms.historyPage, {}, { initialNumItems: 15 });
  const loading = status === "LoadingFirstPage";
  // Newest first, under a heading for each month.
  const months: { title: string; data: Game[] }[] = [];
  for (const g of results) {
    const title = monthYear(g.endedAt);
    const last = months[months.length - 1];
    if (last?.title === title) last.data.push(g);
    else months.push({ title, data: [g] });
  }

  return (
    <Screen style={{ paddingHorizontal: 0 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <TopBar title="Game history" onBack={() => router.back()} />
      </View>
      <SectionList
        sections={months}
        keyExtractor={(g) => g.roomId}
        renderItem={({ item }) => <GameRow game={item} />}
        renderSectionHeader={({ section }) => (
          <Text variant="bodyStrong" style={{ marginTop: 8 }}>
            {section.title}
          </Text>
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingBottom: 24 }}
        onEndReached={() => {
          if (status === "CanLoadMore") loadMore(15);
        }}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={stats?.games ? <Summary stats={stats} /> : undefined}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: 14 }} accessibilityLabel="Loading game history" accessible>
              <Skeleton height={150} radius={28} />
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={104} radius={22} />
              ))}
            </View>
          ) : status === "Exhausted" ? (
            <EmptyState
              scene="deck"
              title="No games yet"
              body="Every game you finish lands here, with the questions you talked through."
              cta={{ label: "Start a game", onPress: () => router.push("/new-game") }}
            />
          ) : undefined
        }
        ListFooterComponent={
          status === "LoadingMore" ? <ActivityIndicator color={c.textSoft} style={{ marginVertical: 16 }} accessibilityLabel="Loading more games" /> : undefined
        }
      />
    </Screen>
  );
}
