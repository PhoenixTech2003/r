"use client";

import { useMutation, useQuery } from "convex/react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { showDialog, showError } from "@/components/Dialog";
import { Sheet } from "@/components/Sheet";
import { Skeleton } from "@/components/Skeleton";
import { Avatar, Button, Field, Screen, Text, TopBar } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { monthYear } from "@/lib/dates";
import { buildSearchParams } from "@/lib/gameParams";

export default function FriendProfilePage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id as Id<"profiles">;

  const profile = useQuery(api.friends.profile, { userId: id });
  const send = useMutation(api.friends.send);
  const remove = useMutation(api.friends.remove);
  const block = useMutation(api.friends.block);
  const [sheet, setSheet] = useState<"block" | "report" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (profile === undefined) {
    return (
      <Screen>
        <TopBar onBack={() => router.back()} />
        <div className="flex flex-col items-center gap-3" aria-label="Loading profile" role="status">
          <Skeleton width={96} height={96} radius={48} />
          <Skeleton width="50%" height={30} radius={10} />
          <Skeleton width="70%" height={14} />
        </div>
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
    if (busy) return;
    setBusy(true);
    try {
      await block({ userId: id, report: withReport ? { reason } : undefined });
      setSheet(null);
      router.back();
    } catch (e) {
      showError("Couldn't block", e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar onBack={() => router.back()} />
      <div className="flex flex-col items-center gap-2">
        <Avatar id={profile._id} name={profile.name} url={profile.avatarUrl} size={96} />
        <Text variant="title" as="h1">
          {profile.name}
        </Text>
        <Text soft className="text-center">
          {facts.join(". ")}.
        </Text>
      </div>

      {profile.status === "accepted" ? (
        <Button
          title="Invite to a game"
          onPress={() => router.push(`/new-game${buildSearchParams({ invite: id })}`)}
        />
      ) : profile.status === "pending" && profile.requestedByMe ? (
        <Button
          title="Cancel request"
          kind="secondary"
          onPress={() =>
            void remove({ userId: id }).catch((e) => showError("Couldn't cancel request", e))
          }
        />
      ) : (
        <Button
          title={profile.status === "pending" ? "Accept friend request" : "Add friend"}
          onPress={() =>
            void send({ userId: id }).catch((e) => showError("Couldn't send request", e))
          }
        />
      )}

      <div className="mt-auto mb-2 flex flex-col gap-1">
        {profile.status === "accepted" ? (
          <Button
            kind="ghost"
            title="Remove friend"
            onPress={() =>
              showDialog(`Remove ${profile.name}?`, "You can add each other again later.", [
                { label: "Cancel", kind: "cancel" },
                {
                  label: "Remove",
                  kind: "destructive",
                  onPress: () =>
                    void remove({ userId: id }).catch((e) => showError("Couldn't remove friend", e)),
                },
              ])
            }
          />
        ) : null}
        <Button kind="ghost" title={`Block ${profile.name}`} onPress={() => setSheet("block")} />
        <Button kind="ghost" title={`Report ${profile.name}`} onPress={() => setSheet("report")} />
      </div>

      <Sheet open={sheet !== null} onClose={() => setSheet(null)}>
        {sheet === "block" ? (
          <>
            <Text variant="title" style={{ fontSize: 26 }}>
              Block {profile.name}?
            </Text>
            <Text soft>
              {profile.name} won’t be able to find you, send you friend requests or invite you to games. They won’t be told you blocked them.
            </Text>
            <Button
              kind="danger"
              title={`Block ${profile.name}`}
              loading={busy}
              onPress={() => void doBlock(false)}
            />
            <Button kind="outline" title="Block and report" onPress={() => setSheet("report")} />
          </>
        ) : (
          <>
            <Text variant="title" style={{ fontSize: 26 }}>
              Report {profile.name}
            </Text>
            <Text soft>Tell us what happened. We’ll review it. Reporting also blocks them.</Text>
            <Field label="What happened?" value={reason} onChangeText={setReason} multiline />
            <Button
              kind="danger"
              title="Block and report"
              loading={busy}
              onPress={() => void doBlock(true)}
            />
          </>
        )}
        <Button kind="ghost" title="Cancel" onPress={() => setSheet(null)} />
      </Sheet>
    </Screen>
  );
}
