import { puzzleProgressLabel } from "@r/shared";
import { usePaginatedQuery, useQuery } from "convex/react";
import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { Scene } from "@/components/category";
import { GAME_CARD_WIDTH, GameCard } from "@/components/GameCard";
import { Skeleton } from "@/components/Skeleton";
import { Avatar, Button, EmptyState, Screen, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
}

export default function Home() {
  const c = useColors();
  const me = useQuery(api.profiles.me);
  const invites = useQuery(api.rooms.myInvites);
  const current = useQuery(api.rooms.current);
  const friends = useQuery(api.friends.list);
  const customGames = useQuery(api.customGames.list);
  const { results, status } = usePaginatedQuery(api.rooms.historyPage, {}, { initialNumItems: 8 });
  const history = status === "LoadingFirstPage" ? undefined : results;
  const online = (friends ?? []).filter((f) => f.online);
  const invite = invites?.[0];
  const unfinished = useQuery(api.puzzles.unfinished)?.find((p) => p.roomId !== current?.roomId);
  const favourite = customGames?.[0];

  return (
    <Screen edges={["top"]} style={{ paddingHorizontal: 0 }}>
      <ScrollView contentContainerStyle={{ gap: 20, paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          {me === undefined ? (
            <Skeleton width="60%" height={34} radius={10} />
          ) : (
            <Text variant="title" numberOfLines={2} style={{ flex: 1, marginRight: 12 }}>
              {greeting()}, {me?.name ?? ""}
            </Text>
          )}
          {me === undefined ? <Skeleton width={44} height={44} radius={22} /> : me ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Your settings" onPress={() => router.push("/(tabs)/you")}>
              <Avatar id={me._id} name={me.name} url={me.avatarUrl} />
            </Pressable>
          ) : null}
        </View>

        {current ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/room/[id]", params: { id: current.roomId } })}
            style={{ backgroundColor: c.highlight, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Text style={{ flex: 1 }} color="#4A1024">
              You’re still in <Text variant="bodyStrong" color="#4A1024">{current.title}</Text>.
            </Text>
            <Text variant="bodyStrong" color="#4A1024">
              Go back
            </Text>
          </Pressable>
        ) : null}
        {/* A paused puzzle can stay open for days, so it doesn't hide invites. */}
        {invite && (!current || current.game === "puzzle") ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/room/[id]", params: { id: invite.roomId } })}
            style={{ backgroundColor: c.highlight, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Text style={{ flex: 1 }} color="#4A1024">
              <Text variant="bodyStrong" color="#4A1024">{invite.fromName} invited you</Text> to {invite.title}.{" "}
              {invite.memberCount} of 4 spots taken.
            </Text>
            <Text variant="bodyStrong" color="#4A1024">
              Join
            </Text>
          </Pressable>
        ) : null}
        {unfinished && !current && !invite ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/room/[id]", params: { id: unfinished.roomId } })}
            style={{ backgroundColor: c.highlight, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Text style={{ flex: 1 }} color="#4A1024">
              Your <Text variant="bodyStrong" color="#4A1024">jigsaw puzzle</Text> is waiting.{" "}
              {puzzleProgressLabel(unfinished.pieceCount, unfinished.groupsLeft)} done.
            </Text>
            <Text variant="bodyStrong" color="#4A1024">
              Continue
            </Text>
          </Pressable>
        ) : null}

        <View style={{ backgroundColor: c.feature, borderRadius: 28, padding: 20, paddingTop: 18, gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text variant="title" color={c.onFeature} style={{ fontSize: 26, lineHeight: 30 }}>
                Start a game
              </Text>
              <Text variant="small" color={c.onFeature} style={{ opacity: 0.85 }}>
                Talk through a deck of questions or piece together a photo, with friends or on your own.
              </Text>
            </View>
            <Scene id="start" width={150} height={100} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button small kind="secondary" title="New game" onPress={() => router.push("/new-game")} />
            {favourite ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/game-settings",
                    params: { mode: "custom", categories: favourite.categories.join(","), customGameId: favourite._id, name: favourite.name },
                  })
                }
                style={{ height: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1.5, borderColor: c.onFeature, justifyContent: "center" }}
              >
                <Text variant="smallStrong" color={c.onFeature}>
                  Play “{favourite.name}”
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Text variant="bodyStrong">Friends online</Text>
          {friends === undefined ? (
            <View style={{ flexDirection: "row", gap: 18 }} accessibilityLabel="Loading friends" accessible>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ alignItems: "center", gap: 6 }}>
                  <Skeleton width={52} height={52} radius={26} />
                  <Skeleton width={44} height={10} />
                </View>
              ))}
            </View>
          ) : friends.length === 0 ? (
            <EmptyState
              scene="quiet"
              title="Bring your people"
              body="Add friends by username and you’ll see here when they’re around to play."
              cta={{ label: "Add a friend", onPress: () => router.push("/add-friend") }}
            />
          ) : online.length === 0 ? (
            <EmptyState
              scene="quiet"
              title="It’s quiet right now"
              body="None of your friends are online. Start a game anyway: invites reach them as a notification."
              cta={{ label: "See your friends", onPress: () => router.push("/(tabs)/friends") }}
            />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>
              {online.map((f) => (
                <Pressable
                  key={f._id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/friend/[id]", params: { id: f._id } })}
                  style={{ alignItems: "center", gap: 4 }}
                >
                  <Avatar id={f._id} name={f.name} url={f.avatarUrl} size={52} dot={f.inGame ? c.accent : c.presence} />
                  <Text variant="small">{f.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>

        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text variant="bodyStrong">Recent games</Text>
            {history?.length ? (
              <Pressable accessibilityRole="link" onPress={() => router.push("/history")} hitSlop={10}>
                <Text variant="smallStrong" soft>
                  See all
                </Text>
              </Pressable>
            ) : null}
          </View>
          {history === undefined ? (
            <View style={{ flexDirection: "row", gap: 12 }} accessibilityLabel="Loading recent games" accessible>
              <Skeleton width={GAME_CARD_WIDTH} height={200} radius={24} />
              <Skeleton width={GAME_CARD_WIDTH} height={200} radius={24} />
            </View>
          ) : null}
          {history?.length === 0 ? (
            <EmptyState
              scene="deck"
              title="No games yet"
              body="Every game you finish lands here, with the questions you talked through."
              cta={{ label: "Start your first game", onPress: () => router.push("/new-game") }}
            />
          ) : null}
          {history?.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={GAME_CARD_WIDTH + 12}
              decelerationRate="fast"
              style={{ marginHorizontal: -20 }}
              contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}
            >
              {history.slice(0, 6).map((g) => (
                <GameCard key={g.roomId} game={g} onPress={() => router.push({ pathname: "/room/[id]", params: { id: g.roomId } })} />
              ))}
            </ScrollView>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
