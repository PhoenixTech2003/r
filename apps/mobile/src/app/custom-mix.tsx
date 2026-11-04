import { CATEGORY_IDS, type CategoryId } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { CategoryTile } from "@/components/category";
import { Button, Field, Screen, Segmented, Text, Toggle, TopBar } from "@/components/ui";
import { Skeleton } from "@/components/Skeleton";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useColors } from "@/theme/ThemeProvider";

export default function CustomMix() {
  const c = useColors();
  const saved = useQuery(api.customGames.list);
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const carry = invite ? { invite } : {};
  const create = useMutation(api.customGames.create);
  const removeGame = useMutation(api.customGames.remove);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<CategoryId[]>([]);
  const [save, setSave] = useState(true);
  const [busy, setBusy] = useState(false);

  const toggle = (id: CategoryId) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const next = async () => {
    setBusy(true);
    try {
      const customGameId = save ? await create({ name: name || "My mix", categories: picked }) : undefined;
      router.push({
        pathname: "/game-settings",
        params: { mode: "custom", categories: picked.join(","), customGameId, name: name || "Custom mix", ...carry },
      });
    } catch (e) {
      Alert.alert("Couldn't save your mix", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="New game" onBack={() => router.back()} />
      <Segmented
        value="custom"
        onChange={(v) => v === "standard" && router.replace({ pathname: "/new-game", params: carry })}
        options={[
          { value: "standard", label: "One category" },
          { value: "custom", label: "Custom mix" },
        ]}
      />
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
        {saved === undefined ? (
          <View style={{ flexDirection: "row", gap: 8 }} accessibilityLabel="Loading saved mixes" accessible>
            <Skeleton width={110} height={44} radius={22} />
            <Skeleton width={90} height={44} radius={22} />
          </View>
        ) : null}
        {saved && saved.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text variant="bodyStrong">Your saved mixes</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {saved.map((g) => (
                <Pressable
                  key={g._id}
                  accessibilityRole="button"
                  accessibilityHint="Long press to delete"
                  onPress={() =>
                    router.push({
                      pathname: "/game-settings",
                      params: { mode: "custom", categories: g.categories.join(","), customGameId: g._id, name: g.name, ...carry },
                    })
                  }
                  onLongPress={() =>
                    Alert.alert(`Delete "${g.name}"?`, undefined, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Delete", style: "destructive", onPress: () => removeGame({ id: g._id }) },
                    ])
                  }
                  style={{ height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.surface, justifyContent: "center" }}
                >
                  <Text variant="smallStrong">{g.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <Field label="Name this mix" value={name} onChangeText={setName} placeholder="Date night" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {CATEGORY_IDS.map((id) => (
            <CategoryTile
              key={id}
              category={id}
              selected={picked.includes(id)}
              onPress={() => toggle(id)}
              ringColor={c.text}
              bgColor={c.bg}
              style={{ width: "48%", flexGrow: 1 }}
            />
          ))}
        </View>
        <Toggle label="Save for later" value={save} onChange={setSave} />
        <Text variant="small" soft>
          {picked.length < 2
            ? "Pick at least two categories."
            : `${picked.length} categories picked. Questions are spread evenly across them.`}
        </Text>
      </ScrollView>
      <View style={{ paddingBottom: 8 }}>
        <Button title="Next" disabled={picked.length < 2} loading={busy} onPress={next} />
      </View>
    </Screen>
  );
}
