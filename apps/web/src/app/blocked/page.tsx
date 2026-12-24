"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { showError } from "@/components/Dialog";
import { SkeletonRows } from "@/components/Skeleton";
import { Button, EmptyState, FriendRow, Screen, TopBar } from "@/components/ui";
import { api } from "@/lib/api";

export default function BlockedPage() {
  const router = useRouter();
  const blocked = useQuery(api.friends.blocked);
  const unblock = useMutation(api.friends.unblock);

  return (
    <Screen>
      <TopBar title="Blocked people" onBack={() => router.back()} />
      <div className="flex flex-1 flex-col">
        {blocked === undefined ? <SkeletonRows count={3} /> : null}
        {blocked?.length === 0 ? (
          <EmptyState title="No one is blocked" body="People you block show up here." />
        ) : null}
        {(blocked ?? []).map((p) => (
          <FriendRow
            key={p._id}
            id={p._id}
            name={p.name}
            subtitle={`@${p.username}`}
            avatarUrl={p.avatarUrl}
            right={
              <Button
                small
                kind="secondary"
                title="Unblock"
                onPress={() =>
                  void unblock({ userId: p._id }).catch((e) => showError("Couldn't unblock", e))
                }
              />
            }
          />
        ))}
      </div>
    </Screen>
  );
}
