"use client";

import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { RequestActions } from "@/components/RequestActions";
import { SkeletonRows } from "@/components/Skeleton";
import { EmptyState, FriendRow, IconButton, Screen, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";

export default function FriendsPage() {
  const c = useColors();
  const router = useRouter();
  const friends = useQuery(api.friends.list);
  const requests = useQuery(api.friends.incoming);
  const [filter, setFilter] = useState("");
  const needle = filter.trim().toLowerCase();
  const shown = (friends ?? []).filter(
    (f) => !needle || f.name.toLowerCase().includes(needle) || f.username.toLowerCase().includes(needle),
  );

  return (
    <Screen withTabBar wide>
      <div className="flex items-center justify-between gap-3">
        <Text variant="title" as="h1">
          Friends
        </Text>
        <IconButton name="plus" label="Add a friend" onPress={() => router.push("/add-friend")} />
      </div>

      <div
        className="flex h-[50px] items-center lg:max-w-xl gap-2.5 rounded-full px-4"
        style={{ backgroundColor: c.surface }}
      >
        <Icon name="search" size={20} color={c.textSoft} />
        <input
          type="search"
          aria-label="Search friends"
          placeholder="Search friends"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:opacity-70"
          style={{ color: c.text }}
        />
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:gap-12">
        {requests && requests.length > 0 ? (
          <section className="flex flex-col gap-2.5 lg:col-start-2 lg:row-start-1">
            <Text variant="bodyStrong" as="h2">
              Friend requests
            </Text>
            {requests.map((r) => (
              <div
                key={r.friendshipId}
                className="rounded-[18px] px-3 [&>div]:border-b-0"
                style={{ backgroundColor: c.card }}
              >
                <FriendRow
                  id={r._id}
                  name={r.name}
                  subtitle={`@${r.username}`}
                  avatarUrl={r.avatarUrl}
                  onPress={() => router.push(`/friend/${r._id}`)}
                  right={<RequestActions friendshipId={r.friendshipId} />}
                />
              </div>
            ))}
          </section>
        ) : null}

        <section className="flex min-w-0 flex-col lg:col-start-1 lg:row-start-1 lg:only:col-span-2 lg:only:grid lg:only:grid-cols-2 lg:only:gap-x-12 lg:only:[&>h2]:col-span-2">
          <Text variant="bodyStrong" as="h2" className="mb-1">
            Your friends
          </Text>
          {friends === undefined ? <SkeletonRows count={5} /> : null}
          {friends?.length === 0 ? (
            <div className="mt-2">
              <EmptyState
                scene="quiet"
                title="No friends yet"
                body="Find people by username, or send them a link to join."
                cta={{ label: "Add a friend", onPress: () => router.push("/add-friend") }}
              />
            </div>
          ) : null}
          {friends && friends.length > 0 && shown.length === 0 ? (
            <Text soft className="py-4">
              No friends match “{filter.trim()}”.
            </Text>
          ) : null}
          {shown.map((f) => (
            <FriendRow
              key={f._id}
              id={f._id}
              name={f.name}
              avatarUrl={f.avatarUrl}
              subtitle={`@${f.username}, ${f.inGame ? "in a game" : f.online ? "online" : "offline"}`}
              dot={f.inGame ? c.accent : f.online ? c.presence : null}
              onPress={() => router.push(`/friend/${f._id}`)}
            />
          ))}
        </section>
      </div>
    </Screen>
  );
}
