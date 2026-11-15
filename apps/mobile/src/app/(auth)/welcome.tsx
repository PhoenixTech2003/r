import { router } from "expo-router";
import { View } from "react-native";
import { Scene } from "@/components/category";
import { Button, Screen, Text } from "@/components/ui";

export default function Welcome() {
  return (
    <Screen>
      <Text style={{ fontFamily: "Gloock_400Regular", fontSize: 96, lineHeight: 96, marginTop: 8 }}>R</Text>
      <Scene id="fun" height={240} />
      <View style={{ gap: 10 }}>
        <Text variant="display">Questions that bring you closer</Text>
        <Text soft>Play with up to 3 friends or your partner over video, one question at a time.</Text>
      </View>
      <View style={{ marginTop: "auto", gap: 12, paddingBottom: 8 }}>
        <Button title="Create account" onPress={() => router.push("/sign-up")} />
        <Button title="Sign in" kind="outline" onPress={() => router.push("/sign-in")} />
      </View>
    </Screen>
  );
}
