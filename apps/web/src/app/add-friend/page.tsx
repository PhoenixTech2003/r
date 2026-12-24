"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { showError } from "@/components/Dialog";
import { Icon } from "@/components/Icon";
import { SkeletonRows } from "@/components/Skeleton";
import { Button, FriendRow, Screen, Text, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { shareOrCopy } from "@/lib/pwa";
import { useColors } from "@/theme/ThemeProvider";

export default function AddFriendPage() {
  const c = useColors();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const me = useQuery(api.profiles.me);
  const results = useQuery(api.profiles.search, { q });
  const friends = useQuery(api.friends.list);
  const outgoing = useQuery(api.friends.outgoingIds);
  const send = useMutation(api.friends.send);

  const friendIds = new Set((friends ?? []).map((f) => f._id));
  const requested = new Set(outgoing ?? []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleShare = async () => {
    try {
      const outcome = await shareOrCopy({
        title: "Play R with me",
        text: `Play R with me! Add me as a friend: @${me?.username ?? ""}`,
        url: typeof window !== "undefined" ? window.location.origin : undefined,
      });
      if (outcome === "copied") {
        setCopied(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopied(false), 2600);
      }
    } catch (e) {
      showError("Couldn't share invite link", e);
    }
  };

  return (
    <Screen>
      <TopBar title="Add a friend" onBack={() => router.back()} />
      <div
        className="flex h-[50px] items-center gap-2.5 rounded-full px-4"
        style={{ backgroundColor: c.card, border: `1.5px solid ${c.text}` }}
      >
        <Icon name="search" size={20} color={c.text} />
        <input
          type="search"
          autoFocus
          aria-label="Search by username"
          placeholder="Search by username"
          autoCapitalize="none"
          spellCheck={false}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:opacity-70"
          style={{ color: c.text }}
        />
      </div>

      <div className="flex flex-1 flex-col">
        {q.trim().length >= 2 && results === undefined ? <SkeletonRows count={2} /> : null}
        {q.trim().length >= 2 && results?.length === 0 ? (
          <Text soft>No one with that username.</Text>
        ) : null}
        {(results ?? []).map((p) => (
          <FriendRow
            key={p._id}
            id={p._id}
            name={p.name}
            subtitle={`@${p.username}`}
            avatarUrl={p.avatarUrl}
            onPress={() => router.push(`/friend/${p._id}`)}
            right={
              friendIds.has(p._id) ? (
                <Text variant="smallStrong" soft>
                  Friends
                </Text>
              ) : requested.has(p._id) ? (
                <Text variant="smallStrong" soft>
                  Requested
                </Text>
              ) : (
                <Button
                  small
                  title="Add"
                  onPress={() =>
                    void send({ userId: p._id }).catch((e) => showError("Couldn't send request", e))
                  }
                />
              )
            }
          />
        ))}
      </div>

      <div
        className="mb-2 flex flex-col gap-3 rounded-3xl p-5"
        style={{ backgroundColor: c.surface }}
      >
        <Text variant="heading">Not on R yet?</Text>
        <Text soft>
          Send them your username and a link to R so they can add you once they’ve signed up.
        </Text>
        <Button
          title={copied ? "Copied to clipboard!" : "Share invite link"}
          icon={copied ? "check" : "share"}
          onPress={() => void handleShare()}
        />
      </div>
    </Screen>
  );
}
