import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Sheet } from "@/components/Sheet";
import { Avatar, Button, Field, Screen, Text, TopBar } from "@/components/ui";
import { Skeleton } from "@/components/Skeleton";
import { api, type Id } from "@/lib/api";
import { monthYear } from "@/lib/dates";
import { useColors } from "@/theme/ThemeProvider";
import { showDialog, showError } from "@/components/Dialog";

export default function FriendProfile() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: Id<"profiles"> }>();
  const profile = useQuery(api.friends.profile, { userId: id });
  const send = useMutation(api.friends.send);
  const remove = useMutation(api.friends.remove);
  const block = useMutation(api.friends.block);
  const [sheet, setSheet] = useState<"block" | "report" | null>(null);
  const [reason, setReason] = useState("");

  if (profile === undefined) {
    return (
      <Screen>
        <TopBar onBack={() => router.back()} />
        <View style={{ alignItems: "center", gap: 12 }} accessibilityLabel="Loading profile" accessible>
          <Skeleton width={96} height={96} radius={48} />
          <Skeleton width="50%" height={30} radius={10} />
          <Skeleton width="70%" height={14} />
        </View>
        <Skeleton height={56} radius={28} style={{ marginTop: 8 }} />
      </Screen>
    );
  }
  if (profile === null) {
    return (
      <Screen>
        <TopBar onBack={() => router.back()} />
        <Text soft>This profile isn’t available.</Text>
      </Screen>
    );
  }

  const facts = [
    `@${profile.username}`,
    profile.since ? `Friends since ${monthYear(profile.since)}` : null,
    profile.gamesTogether ? `${profile.gamesTogether} games together` : null,
  ].filter(Boolean);

  const doBlock = async (withReport: boolean) => {
    try {
      await block({ userId: id, report: withReport ? { reason } : undefined });
      setSheet(null);
      router.back();
    } catch (e) {
      showError("Couldn't block", e);
    }
  };

  return (
    <Screen>
      <TopBar onBack={() => router.back()} />
      <View style={{ alignItems: "center", gap: 8 }}>
        <Avatar id={profile._id} name={profile.name} url={profile.avatarUrl} size={96} />
        <Text variant="title">{profile.name}</Text>
        <Text soft style={{ textAlign: "center" }}>
          {facts.join(". ")}.
        </Text>
      </View>
      {profile.status === "accepted" ? (
        <Button title="Invite to a game" onPress={() => router.push({ pathname: "/new-game", params: { invite: id } })} />
      ) : profile.status === "pending" && profile.requestedByMe ? (
        <Button title="Cancel request" kind="secondary" onPress={() => remove({ userId: id })} />
      ) : (
        <Button
          title={profile.status === "pending" ? "Accept friend request" : "Add friend"}
          onPress={() => send({ userId: id }).catch((e) => showError("Couldn't send request", e))}
        />
      )}
      <View style={{ marginTop: "auto", gap: 4, marginBottom: 8 }}>
        {profile.status === "accepted" ? (
          <Button
            kind="ghost"
            title="Remove friend"
            onPress={() =>
              showDialog(`Remove ${profile.name}?`, "You can add each other again later.", [
                { label: "Cancel", kind: "cancel" },
                { label: "Remove", kind: "destructive", onPress: () => remove({ userId: id }) },
              ])
            }
          />
        ) : null}
        <Button kind="ghost" title={`Block ${profile.name}`} onPress={() => setSheet("block")} />
        <Button kind="ghost" title={`Report ${profile.name}`} onPress={() => setSheet("report")} />
      </View>

      <Sheet open={sheet !== null} onClose={() => setSheet(null)}>
        {sheet === "block" ? (
          <>
            <Text variant="title" style={{ fontSize: 26 }}>
              Block {profile.name}?
            </Text>
            <Text soft>
              {profile.name} won’t be able to find you, send you friend requests or invite you to games. They won’t be told you blocked them.
            </Text>
            <Button kind="danger" title={`Block ${profile.name}`} onPress={() => doBlock(false)} />
            <Button kind="outline" title="Block and report" onPress={() => setSheet("report")} />
          </>
        ) : (
          <>
            <Text variant="title" style={{ fontSize: 26 }}>
              Report {profile.name}
            </Text>
            <Text soft>Tell us what happened. We’ll review it. Reporting also blocks them.</Text>
            <Field label="What happened?" value={reason} onChangeText={setReason} multiline style={{ height: 96 }} />
            <Button kind="danger" title="Block and report" onPress={() => doBlock(true)} />
          </>
        )}
        <Button kind="ghost" title="Cancel" onPress={() => setSheet(null)} />
      </Sheet>
      <View style={{ height: 0, backgroundColor: c.bg }} />
    </Screen>
  );
}
