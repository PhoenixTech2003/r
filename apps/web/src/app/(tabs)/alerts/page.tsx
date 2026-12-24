"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { showError } from "@/components/Dialog";
import { RequestActions } from "@/components/RequestActions";
import { SkeletonRows } from "@/components/Skeleton";
import { Button, EmptyState, FriendRow, Screen, Text } from "@/components/ui";
import { api, type Id } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";

export default function AlertsPage() {
  const c = useColors();
  const router = useRouter();
  const invites = useQuery(api.rooms.myInvites);
  const requests = useQuery(api.friends.incoming);
  const decline = useMutation(api.rooms.decline);
  const [decliningId, setDecliningId] = useState<Id<"invites"> | null>(null);

  const empty = invites?.length === 0 && requests?.length === 0;

  const handleDecline = async (inviteId: Id<"invites">) => {
    setDecliningId(inviteId);
    try {
      await decline({ inviteId });
    } catch (e) {
      showError("Couldn't decline invite", e);
    } finally {
      setDecliningId(null);
    }
  };

  return (
    <Screen withTabBar>
      <Text variant="title" as="h1">
        Alerts
      </Text>
      {invites === undefined || requests === undefined ? <SkeletonRows count={3} /> : null}
      {empty ? (
        <EmptyState
          title="You're all caught up"
          body="Game invites and friend requests show up here."
        />
      ) : null}
      {invites && invites.length > 0 ? (
        <section className="flex flex-col gap-2.5">
          <Text variant="bodyStrong" as="h2">
            Game invites
          </Text>
          {invites.map((inv) => (
            <div
              key={inv.inviteId}
              className="flex flex-col gap-3 rounded-[20px] p-4"
              style={{ backgroundColor: c.highlight }}
            >
              <Text color="#4A1024">
                <Text variant="bodyStrong" color="#4A1024">
                  {inv.fromName}
                </Text>{" "}
                invited you to {inv.title}.{" "}
                {inv.status === "live" ? "The game is live." : "They're in the lobby."}{" "}
                {inv.memberCount} of 4 spots taken.
              </Text>
              <div className="flex gap-2">
                <Button
                  small
                  title="Open"
                  onPress={() => router.push(`/room/${inv.roomId}`)}
                />
                <Button
                  small
                  kind="secondary"
                  title="Decline"
                  loading={decliningId === inv.inviteId}
                  disabled={decliningId !== null}
                  onPress={() => void handleDecline(inv.inviteId)}
                />
              </div>
            </div>
          ))}
        </section>
      ) : null}
      {requests && requests.length > 0 ? (
        <section className="flex flex-col gap-1">
          <Text variant="bodyStrong" as="h2">
            Friend requests
          </Text>
          {requests.map((r) => (
            <FriendRow
              key={r.friendshipId}
              id={r._id}
              name={r.name}
              subtitle={`@${r.username}`}
              avatarUrl={r.avatarUrl}
              onPress={() => router.push(`/friend/${r._id}`)}
              right={<RequestActions friendshipId={r.friendshipId} />}
            />
          ))}
        </section>
      ) : null}
    </Screen>
  );
}
