import { CATEGORIES, fonts, type CategoryId } from "@r/shared";
import { Pressable, View } from "react-native";
import { relativeDay } from "@/lib/dates";
import { Scene } from "./category";
import { Avatar, Text } from "./ui";

export const GAME_CARD_WIDTH = 236;

type Game = {
  title: string;
  categories: CategoryId[];
  people: { _id: string; name: string; avatarUrl: string | null }[];
  questionsPlayed: number;
  questionLimit: number;
  endedAt: number;
};

/** A finished game, drawn like one of its question cards. */
export function GameCard({ game, onPress }: { game: Game; onPress: () => void }) {
  const first = game.categories[0] ?? "fun";
  const { color, ink } = CATEGORIES[first];
  const names = game.people.map((p) => p.name);
  const progress = game.questionLimit ? Math.min(1, game.questionsPlayed / game.questionLimit) : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.title}${names.length ? ` with ${names.join(" and ")}` : ""}, ${game.questionsPlayed} of ${game.questionLimit} questions, ${relativeDay(game.endedAt)}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width: GAME_CARD_WIDTH,
        borderRadius: 24,
        backgroundColor: color,
        overflow: "hidden",
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View style={{ height: 96, paddingTop: 8, paddingHorizontal: 8 }}>
        <Scene id={first} height={88} />
        <View
          style={{ position: "absolute", top: 10, left: 12, backgroundColor: "rgba(255,255,255,0.55)", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}
        >
          <Text variant="label" color={ink} style={{ fontSize: 12 }}>
            {relativeDay(game.endedAt)}
          </Text>
        </View>
        {game.categories.length > 1 ? (
          <View style={{ position: "absolute", top: 12, right: 12, flexDirection: "row", gap: 3 }}>
            {game.categories.slice(0, 5).map((cat) => (
              <View key={cat} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: CATEGORIES[cat].color, borderWidth: 1.5, borderColor: ink }} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={{ padding: 14, paddingTop: 10, gap: 10 }}>
        <View style={{ gap: 2 }}>
          <Text numberOfLines={1} color={ink} style={{ fontFamily: fonts.display, fontSize: 19, lineHeight: 23 }}>
            {game.title}
          </Text>
          <Text variant="small" numberOfLines={1} color={ink} style={{ opacity: 0.8 }}>
            {names.length ? `with ${names.join(" and ")}` : "Just you"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flexDirection: "row" }}>
            {game.people.slice(0, 3).map((p, i) => (
              <View key={p._id} style={{ marginLeft: i ? -8 : 0, borderRadius: 15, borderWidth: 2, borderColor: color }}>
                <Avatar id={p._id} name={p.name} url={p.avatarUrl} size={26} />
              </View>
            ))}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ height: 5, borderRadius: 3, backgroundColor: ink, opacity: 0.18 }} />
            <View style={{ position: "absolute", height: 5, borderRadius: 3, backgroundColor: ink, width: `${progress * 100}%` }} />
            <Text variant="label" color={ink} style={{ fontSize: 12 }}>
              {game.questionsPlayed} of {game.questionLimit} questions
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
