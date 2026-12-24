"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Scene } from "@/components/category";
import { GAME_CARD_WIDTH, GameCard } from "@/components/GameCard";
import { InstallBanner } from "@/components/InstallPrompt";
import { Skeleton } from "@/components/Skeleton";
import { Avatar, Button, EmptyState, Screen, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { buildSearchParams } from "@/lib/gameParams";
import { useColors } from "@/theme/ThemeProvider";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
}

export default function HomePage() {
  const c = useColors();
  const router = useRouter();
  const me = useQuery(api.profiles.me);
  const invites = useQuery(api.rooms.myInvites);
  const current = useQuery(api.rooms.current);
  const friends = useQuery(api.friends.list);
  const customGames = useQuery(api.customGames.list);
  const { results, status } = usePaginatedQuery(api.rooms.historyPage, {}, { initialNumItems: 8 });
  const history = status === "LoadingFirstPage" ? undefined : results;
  const online = (friends ?? []).filter((f) => f.online);
  const invite = invites?.[0];
  const favourite = customGames?.[0];

  return (
    <Screen withTabBar padded={false}>
      <div className="flex flex-col gap-5 px-5">
        <div className="flex items-center justify-between gap-3">
          {me === undefined ? (
            <Skeleton width="60%" height={34} radius={10} />
          ) : (
            <Text variant="title" as="h1" className="line-clamp-2 flex-1">
              {greeting()}, {me?.name ?? ""}
            </Text>
          )}
          {me === undefined ? (
            <Skeleton width={44} height={44} radius={22} />
          ) : me ? (
            <Link
              href="/you"
              aria-label="Your settings"
              className="shrink-0 rounded-full transition-transform active:scale-95"
            >
              <Avatar id={me._id} name={me.name} url={me.avatarUrl} />
            </Link>
          ) : null}
        </div>

        <InstallBanner />

        {current ? (
          <Link
            href={`/room/${current.roomId}`}
            className="flex items-center gap-3 rounded-[18px] p-4 transition-transform active:scale-[0.99]"
            style={{ backgroundColor: c.highlight }}
          >
            <Text className="flex-1" color="#4A1024">
              You’re still in{" "}
              <Text variant="bodyStrong" color="#4A1024">
                {current.title}
              </Text>
              .
            </Text>
            <Text variant="bodyStrong" color="#4A1024" className="shrink-0">
              Go back
            </Text>
          </Link>
        ) : invite ? (
          <Link
            href={`/room/${invite.roomId}`}
            className="flex items-center gap-3 rounded-[18px] p-4 transition-transform active:scale-[0.99]"
            style={{ backgroundColor: c.highlight }}
          >
            <Text className="flex-1" color="#4A1024">
              <Text variant="bodyStrong" color="#4A1024">
                {invite.fromName} invited you
              </Text>{" "}
              to {invite.title}. {invite.memberCount} of 4 spots taken.
            </Text>
            <Text variant="bodyStrong" color="#4A1024" className="shrink-0">
              Join
            </Text>
          </Link>
        ) : null}

        <div
          className="flex flex-col gap-3 rounded-[28px] p-5 pt-[18px]"
          style={{ backgroundColor: c.feature }}
        >
          <div className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <Text
                variant="title"
                as="h2"
                color={c.onFeature}
                style={{ fontSize: 26, lineHeight: "30px" }}
              >
                Start a game
              </Text>
              <Text variant="small" color={c.onFeature} style={{ opacity: 0.85 }}>
                Pick a category, invite up to 3 friends, and talk it through.
              </Text>
            </div>
            <Scene id="start" width={150} height={100} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              small
              kind="secondary"
              title="New game"
              onPress={() => router.push("/new-game")}
            />
            {favourite ? (
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/game-settings${buildSearchParams({
                      mode: "custom",
                      categories: favourite.categories.join(","),
                      customGameId: favourite._id,
                      name: favourite.name,
                    })}`,
                  )
                }
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full px-[18px] text-[14px] font-semibold transition-opacity active:opacity-85"
                style={{
                  border: `1.5px solid ${c.onFeature}`,
                  color: c.onFeature,
                }}
              >
                Play “{favourite.name}”
              </button>
            ) : null}
          </div>
        </div>

        <section className="flex flex-col gap-2.5">
          <Text variant="bodyStrong" as="h2">
            Friends online
          </Text>
          {friends === undefined ? (
            <div className="flex gap-[18px]" aria-label="Loading friends" role="status">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <Skeleton width={52} height={52} radius={26} />
                  <Skeleton width={44} height={10} />
                </div>
              ))}
            </div>
          ) : friends.length === 0 ? (
            <EmptyState
              scene="quiet"
              title="Bring your people"
              body="Add friends by username and you’ll see here when they’re around to play."
              cta={{ label: "Add a friend", onPress: () => router.push("/add-friend") }}
            />
          ) : online.length === 0 ? (
            <EmptyState
              scene="quiet"
              title="It’s quiet right now"
              body="None of your friends are online. Start a game anyway: invites reach them as a notification."
              cta={{ label: "See your friends", onPress: () => router.push("/friends") }}
            />
          ) : (
            <div className="no-scrollbar -mx-5 flex gap-[18px] overflow-x-auto px-5">
              {online.map((f) => (
                <Link
                  key={f._id}
                  href={`/friend/${f._id}`}
                  className="flex shrink-0 flex-col items-center gap-1 transition-transform active:scale-95"
                >
                  <Avatar
                    id={f._id}
                    name={f.name}
                    url={f.avatarUrl}
                    size={52}
                    dot={f.inGame ? c.accent : c.presence}
                  />
                  <Text variant="small" className="max-w-[72px] truncate">
                    {f.name}
                  </Text>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Text variant="bodyStrong" as="h2">
              Recent games
            </Text>
            {history?.length ? (
              <Link href="/history" className="py-1">
                <Text variant="smallStrong" soft>
                  See all
                </Text>
              </Link>
            ) : null}
          </div>
          {history === undefined ? (
            <div className="no-scrollbar flex gap-3 overflow-x-auto" aria-label="Loading recent games" role="status">
              <Skeleton width={GAME_CARD_WIDTH} height={200} radius={24} />
              <Skeleton width={GAME_CARD_WIDTH} height={200} radius={24} />
            </div>
          ) : null}
          {history?.length === 0 ? (
            <EmptyState
              scene="deck"
              title="No games yet"
              body="Every game you finish lands here, with the questions you talked through."
              cta={{ label: "Start your first game", onPress: () => router.push("/new-game") }}
            />
          ) : null}
          {history?.length ? (
            <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5">
              {history.slice(0, 6).map((g) => (
                <GameCard
                  key={g.roomId}
                  game={g}
                  onPress={() => router.push(`/room/${g.roomId}`)}
                />
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </Screen>
  );
}
