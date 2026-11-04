import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { ScrollView } from "react-native";
import { FriendRow } from "@/components/FriendRow";
import { SkeletonRows } from "@/components/Skeleton";
import { Button, EmptyState, Screen, TopBar } from "@/components/ui";
import { api } from "@/lib/api";

export default function Blocked() {
  const blocked = useQuery(api.friends.blocked);
  const unblock = useMutation(api.friends.unblock);
  return (
    <Screen>
      <TopBar title="Blocked people" onBack={() => router.back()} />
      <ScrollView>
        {blocked === undefined ? <SkeletonRows count={3} /> : null}
        {blocked?.length === 0 ? <EmptyState title="No one is blocked" body="People you block show up here." /> : null}
        {(blocked ?? []).map((p) => (
          <FriendRow
            key={p._id}
            id={p._id}
            name={p.name}
            subtitle={`@${p.username}`}
            avatarUrl={p.avatarUrl}
            right={<Button small kind="secondary" title="Unblock" onPress={() => unblock({ userId: p._id })} />}
          />
        ))}
      </ScrollView>
    </Screen>
  );
}
