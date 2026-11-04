import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { AvatarPicker } from "@/components/AvatarPicker";
import { Skeleton } from "@/components/Skeleton";
import { Button, Section, Segmented, Screen, Text, Toggle } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/errors";
import { uploadImage } from "@/lib/upload";
import { useTheme, type Appearance } from "@/theme/ThemeProvider";

export default function You() {
  const { appearance, setAppearance, colors: c } = useTheme();
  const me = useQuery(api.profiles.me);
  const blocked = useQuery(api.friends.blocked);
  const setAdult = useMutation(api.profiles.setAdultMode);
  const setNotifyOnline = useMutation(api.profiles.setNotifyFriendOnline);
  const update = useMutation(api.profiles.update);
  const uploadUrl = useMutation(api.profiles.generateAvatarUploadUrl);
  const [saving, setSaving] = useState(false);
  if (!me) {
    return (
      <Screen edges={["top"]}>
        <View style={{ gap: 14 }} accessibilityLabel="Loading settings" accessible>
          <Text variant="title" style={{ marginBottom: 6 }}>
            Settings
          </Text>
          <Section>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <Skeleton width={72} height={72} radius={36} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="60%" height={20} />
                <Skeleton width="40%" height={14} />
              </View>
            </View>
          </Section>
          <Skeleton height={120} radius={22} />
          <Skeleton height={160} radius={22} />
        </View>
      </Screen>
    );
  }

  const toggleAdult = (on: boolean) => {
    if (!on) return setAdult({ on }).catch((e) => Alert.alert("Couldn't change 18+ mode", errorMessage(e)));
    Alert.alert(
      "Turn on 18+ mode?",
      "This allows more intimate Romance & Intimacy questions. It's only used in games where everyone has it on.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Turn on", onPress: () => setAdult({ on: true }).catch((e) => Alert.alert("Couldn't turn on 18+ mode", errorMessage(e))) },
      ],
    );
  };

  return (
    <Screen edges={["top"]} style={{ paddingHorizontal: 0 }}>
      <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: 24 }}>
        <Text variant="title" style={{ marginBottom: 6 }}>
          Settings
        </Text>
        <Section>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <AvatarPicker
              size={72}
              value={me.avatarUrl}
              onChange={async (img) => {
                setSaving(true);
                try {
                  await update({ avatarId: await uploadImage(await uploadUrl(), img.uri, img.mimeType) });
                } catch (e) {
                  Alert.alert("Couldn't update your photo", errorMessage(e));
                } finally {
                  setSaving(false);
                }
              }}
            />
            <View style={{ flex: 1 }}>
              <Text variant="heading">{me.name}</Text>
              <Text soft>@{me.username}</Text>
              {saving ? <Text variant="small" soft>Saving photo…</Text> : null}
            </View>
          </View>
        </Section>
        <Section title="Appearance">
          <Segmented<Appearance>
            value={appearance}
            onChange={setAppearance}
            options={[
              { value: "system", label: "Match phone" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
          <Text variant="small" soft>
            Game rooms are always dark.
          </Text>
        </Section>
        <Section title="Notifications">
          <Toggle
            label="Friends coming online"
            description="Get a notification when a friend opens R."
            value={me.notifyFriendOnline}
            onChange={(on) => setNotifyOnline({ on })}
          />
          <Text variant="small" soft>
            Invites, mentions and friend requests are always sent. Turn notifications off in your phone’s settings to stop them.
          </Text>
        </Section>
        <Section title="18+ mode">
          <Toggle
            label="Allow 18+ questions"
            description={
              me.isAdult
                ? "More intimate Romance & Intimacy questions. Only used in rooms where everyone has this on."
                : "Only available if you're 18 or older."
            }
            value={me.adultModeOptIn}
            disabled={!me.isAdult}
            onChange={toggleAdult}
          />
        </Section>
        <Pressable accessibilityRole="button" onPress={() => router.push("/history")} style={{ flexDirection: "row", justifyContent: "space-between", padding: 6, minHeight: 44, alignItems: "center" }}>
          <Text variant="bodyStrong">Game history</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push("/blocked")} style={{ flexDirection: "row", justifyContent: "space-between", padding: 6, minHeight: 44, alignItems: "center" }}>
          <Text variant="bodyStrong">Blocked people</Text>
          <Text soft>{blocked?.length ?? 0}</Text>
        </Pressable>
        <Button title="Sign out" kind="outline" onPress={() => authClient.signOut()} style={{ borderColor: c.rule }} />
      </ScrollView>
    </Screen>
  );
}
