import { GAME_LIBRARY } from "@r/shared";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { Scene } from "@/components/category";
import { Icon } from "@/components/Icon";
import { Screen, Text, TopBar } from "@/components/ui";

const ink = "#4A1024";

export default function NewGame() {
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  return (
    <Screen>
      <TopBar title="Game library" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        {GAME_LIBRARY.map((game) => (
          <Pressable
            key={game.path}
            accessibilityRole="button"
            accessibilityLabel={`${game.title}, ${game.players}. ${game.description}`}
            onPress={() => router.push({ pathname: game.path, params: invite ? { invite } : {} })}
            style={({ pressed }) => ({
              backgroundColor: game.background, borderRadius: 28, padding: 20, gap: 8, opacity: pressed ? 0.85 : 1,
            })}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text variant="smallStrong" color={ink}>{game.players}</Text>
              <View style={{ borderRadius: 18, padding: 8, backgroundColor: "#FFFFFF99" }}>
                <Icon name="next" color={ink} size={20} />
              </View>
            </View>
            <Scene id={game.scene} height={112} />
            <Text variant="title" color={ink} style={{ fontSize: 26 }}>{game.title}</Text>
            <Text variant="small" color={ink}>{game.description}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}
