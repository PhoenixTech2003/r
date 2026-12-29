"use client";

import { puzzleProgressLabel } from "@r/shared";
import { usePaginatedQuery, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Scene } from "@/components/category";
import { GameCard } from "@/components/GameCard";
import { Icon } from "@/components/Icon";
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
  const unfinished = useQuery(api.puzzles.unfinished)?.find((p) => p.roomId !== current?.roomId);
  const favourite = customGames?.[0];

  return (
    <Screen withTabBar wide>
      <div className="flex flex-col gap-5 lg:gap-7">
        <div className="flex items-center justify-between gap-3">
          {me === undefined ? (
            <Skeleton width="60%" height={34} radius={10} />
          ) : (
            <Text variant="title" as="h1" className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">
              {greeting()}, {me?.name ?? ""}
            </Text>
          )}
          {me === undefined ? (
            <Skeleton width={44} height={44} radius={22} />
          ) : me ? (
            <Link
              href="/you"
              aria-label="Your settings"
              className="shrink-0 rounded-full transition-transform active:scale-95 lg:hidden"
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
        ) : null}
        {/* A paused puzzle can stay open for days, so it doesn't hide invites. */}
        {invite && (!current || current.game === "puzzle") ? (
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
        {unfinished && !current && !invite ? (
          <Link
            href={`/room/${unfinished.roomId}`}
            className="flex items-center gap-3 rounded-[18px] p-4 transition-transform active:scale-[0.99]"
            style={{ backgroundColor: c.highlight }}
          >
            <Text className="flex-1" color="#4A1024">
              Your{" "}
              <Text variant="bodyStrong" color="#4A1024">
                jigsaw puzzle
              </Text>{" "}
              is waiting. {puzzleProgressLabel(unfinished.pieceCount, unfinished.groupsLeft)} done.
            </Text>
            <Text variant="bodyStrong" color="#4A1024" className="shrink-0">
              Continue
            </Text>
          </Link>
        ) : null}

        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)] lg:items-start lg:gap-6 xl:gap-9">
          <div
            className="relative flex flex-col gap-3 rounded-[28px] p-5 pt-[18px] lg:min-h-64 lg:justify-center lg:gap-6 lg:py-9 lg:pr-[42%] lg:pl-6 xl:pl-9"
            style={{ backgroundColor: c.feature }}
          >
            <div className="flex items-end gap-2">
              <div className="flex flex-1 flex-col gap-1.5">
                <Text
                  variant="title"
                  as="h2"
                  color={c.onFeature}
                  className="max-lg:text-[26px] max-lg:leading-[30px] lg:text-[40px] lg:leading-tight"
                >
                  Start a game
                </Text>
                <Text variant="small" className="lg:max-w-xs lg:text-lg" color={c.onFeature} style={{ opacity: 0.85 }}>
                  Talk through a deck of questions or piece together a photo, with friends or on your own.
                </Text>
              </div>
              <div className="h-[100px] w-[150px] shrink-0 lg:absolute lg:inset-y-0 lg:right-[3%] lg:h-auto lg:w-[40%]">
                <Scene id="start" height="100%" />
              </div>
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
                  className="inline-flex min-h-11 max-w-full cursor-pointer wrap-anywhere items-center justify-center rounded-full px-[18px] text-[14px] font-semibold transition-opacity active:opacity-85"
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

          <section className="flex min-w-0 flex-col gap-2.5 lg:row-span-2">
            <div className="flex items-center justify-between">
              <Text variant="bodyStrong" as="h2" className="lg:font-display lg:text-2xl lg:font-normal">
                Friends online
              </Text>
              <Link href="/add-friend" className="hidden items-center gap-1 text-sm font-semibold hover:underline lg:flex">
                <Icon name="plus" size={16} /> Add friend
              </Link>
            </div>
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
              <div className="-mx-5 flex gap-[18px] overflow-x-auto px-5 max-lg:no-scrollbar lg:mx-0 lg:max-h-[60dvh] lg:flex-col lg:gap-0 lg:overflow-y-auto lg:px-0">
                {online.map((f) => (
                  <div key={f._id} className="flex shrink-0 items-center lg:gap-2 lg:border-b lg:border-(--r-rule) lg:py-2.5">
                    <Link
                      href={`/friend/${f._id}`}
                      className="flex min-w-0 flex-col items-center gap-1 transition-transform active:scale-95 lg:flex-1 lg:flex-row lg:gap-3 lg:focus-visible:-outline-offset-2"
                    >
                      <Avatar
                        id={f._id}
                        name={f.name}
                        url={f.avatarUrl}
                        size={52}
                        dot={f.inGame ? c.accent : c.presence}
                      />
                      <div className="min-w-0">
                        <Text variant="small" as="div" className="max-w-[72px] truncate lg:max-w-none lg:text-base lg:font-semibold">
                          {f.name}
                        </Text>
                        <Text variant="small" soft className="hidden lg:block">
                          {f.inGame ? "In a game" : "Online"}
                        </Text>
                      </div>
                    </Link>
                    {!f.inGame && !current ? (
                      <Link
                        href={`/new-game${buildSearchParams({ invite: f._id })}`}
                        aria-label={`Invite ${f.name} to a game`}
                        className="hidden rounded-full bg-(--r-surface) px-4 py-2 text-sm font-semibold lg:block lg:focus-visible:-outline-offset-2"
                      >
                        Invite
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-2 lg:gap-4">
            <div className="flex items-center justify-between">
              <Text variant="bodyStrong" as="h2" className="lg:font-display lg:text-2xl lg:font-normal">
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
              <div className="recent-games" aria-label="Loading recent games" role="status">
                <div className="shrink-0"><Skeleton height={200} radius={24} /></div>
                <div className="shrink-0"><Skeleton height={200} radius={24} /></div>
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
              <div className="recent-games">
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
      </div>
    </Screen>
  );
}
