"use client";

import { darkTheme, palette } from "@r/shared";
import { useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { showDialog, showError } from "@/components/Dialog";
import { api, type Id } from "@/lib/api";
import { SkeletonMessages } from "../Skeleton";
import { Avatar, IconButton, Text } from "../ui";

type Member = { _id: Id<"profiles">; name: string; avatarUrl: string | null };

function TrashIcon({ color }: { color: string }) {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 6h18 M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2 M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6 M10 11v6 M14 11v6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Room chat. Bottom sheet on phones, drawer on laptops, docked beside the deck on wide screens. */
export function ChatSheet({
  open,
  docked,
  onClose,
  roomId,
  members,
  onlineIds,
  meId,
}: {
  open: boolean;
  docked: boolean;
  onClose: () => void;
  roomId: Id<"rooms">;
  members: Member[];
  onlineIds: Set<string>;
  meId: string;
}) {
  const c = darkTheme;
  const messages = useQuery(api.messages.list, { roomId });
  const send = useMutation(api.messages.send);
  const remove = useMutation(api.messages.remove);
  const [text, setText] = useState("");
  const [mentions, setMentions] = useState<Map<string, Id<"profiles">>>(new Map());
  const [viewportStyle, setViewportStyle] = useState<{ top: number; height: number } | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const query = /(?:^|\s)@([^\s@]*)$/.exec(text)?.[1];
  const candidates = useMemo(
    () =>
      query === undefined
        ? []
        : members.filter((m) => m._id !== meId && m.name.toLowerCase().startsWith(query.toLowerCase())),
    [query, members, meId],
  );

  // Escape closes only the topmost dialog.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector('[role="alertdialog"]')) return;
      if (docked && document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, docked]);

  // Track visualViewport so iOS/Android virtual keyboards never hide the composer.
  useEffect(() => {
    if (docked || !open || typeof window === "undefined") return;
    const vv = window.visualViewport;
    if (!vv) return;

    const sync = () => {
      setViewportStyle({ top: vv.offsetTop, height: vv.height });
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, [open, docked]);

  // Auto-scroll to newest message whenever the drawer opens or new messages arrive.
  const messageCount = messages?.length ?? 0;
  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [open, messageCount]);

  if (!open) return null;

  const pick = (m: Member) => {
    setText((t) => t.replace(/@([^\s@]*)$/, `@${m.name} `));
    setMentions((prev) => new Map(prev).set(m.name, m._id));
    inputRef.current?.focus();
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body) return;
    const ids = [...mentions].filter(([name]) => body.includes(`@${name}`)).map(([, id]) => id);
    setText("");
    setMentions(new Map());
    try {
      await send({ roomId, body, mentions: ids });
    } catch (err) {
      setText(body);
      showError("Couldn't send", err);
    }
  };

  const confirmDelete = (messageId: Id<"messages">) => {
    showDialog("Delete this message?", "It's removed for everyone in the room.", [
      { label: "Cancel", kind: "cancel" },
      {
        label: "Delete",
        kind: "destructive",
        onPress: () => remove({ messageId }).catch((err) => showError("Couldn't delete", err)),
      },
    ]);
  };

  const renderBody = (body: string, mine: boolean) => {
    const parts = body.split(/(@\S+(?:\s\S+)?)/g);
    return (
      <Text color={mine ? c.onPrimary : c.text} className="break-words whitespace-pre-wrap">
        {parts.map((part, i) => {
          const tagged = members.some((m) => part.startsWith(`@${m.name}`));
          return tagged ? (
            <Text key={i} variant="bodyStrong" color={mine ? palette.wine : c.highlight}>
              {part}
            </Text>
          ) : (
            part
          );
        })}
      </Text>
    );
  };

  return (
    <div
      className={docked
        ? "min-h-0"
        : "fixed inset-0 z-40 flex items-end justify-center lg:items-stretch lg:justify-end"}
      style={!docked && viewportStyle ? viewportStyle : undefined}
    >
      {!docked ? (
        <button
          type="button"
          aria-label="Close chat"
          onClick={onClose}
          className="fixed inset-0 cursor-default"
          style={{ backgroundColor: "rgba(30,13,22,0.58)" }}
        />
      ) : null}

      <div
        role="dialog"
        aria-modal={!docked}
        aria-label="Room chat"
        className={`relative z-10 flex h-full w-full flex-col gap-3 px-[18px] pt-3 pb-[max(env(safe-area-inset-bottom,0px),16px)] lg:py-5 ${
          docked
            ? "rounded-[28px]"
            : "r-slide-up max-h-[75dvh] rounded-t-[28px] shadow-2xl lg:max-h-none lg:w-[400px] lg:rounded-t-none lg:rounded-l-[28px]"
        }`}
        style={{ backgroundColor: c.surface, color: c.text }}
      >
        <div
          aria-hidden="true"
          className="mx-auto h-[5px] w-10 shrink-0 rounded-full lg:hidden"
          style={{ backgroundColor: "#5a3a48" }}
        />

        <div className="flex shrink-0 items-center justify-between">
          <Text variant="heading" color={c.text} as="h2">
            Chat
          </Text>
          <IconButton name="close" label="Close chat" onPress={onClose} bg={c.bg} color={c.text} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-0.5 pb-1">
          {messages === undefined ? (
            <SkeletonMessages />
          ) : messages.length === 0 ? (
            <Text soft color={c.textSoft}>
              Say hi, or tag someone with @.
            </Text>
          ) : (
            messages.map((item) => (
              <div
                key={item._id}
                onContextMenu={
                  item.mine
                    ? (e) => {
                        e.preventDefault();
                        confirmDelete(item._id);
                      }
                    : undefined
                }
                className={`group flex items-end gap-2.5 ${item.mine ? "flex-row-reverse" : "flex-row"}`}
              >
                {!item.mine && item.author ? (
                  <Avatar id={item.author._id} name={item.author.name} url={item.author.avatarUrl} size={30} />
                ) : null}

                <div
                  className={`flex max-w-[78%] flex-col gap-0.5 ${item.mine ? "items-end" : "items-start"}`}
                >
                  {!item.mine ? (
                    <Text variant="label" color={c.textSoft} style={{ fontSize: 12 }}>
                      {item.author?.name ?? "Someone"}
                    </Text>
                  ) : null}
                  <div
                    className="max-w-full rounded-2xl px-3 py-2 wrap-anywhere"
                    style={{ backgroundColor: item.mine ? c.primary : c.bg }}
                  >
                    {renderBody(item.body, item.mine)}
                  </div>
                </div>

                {item.mine ? (
                  <button
                    type="button"
                    aria-label="Delete message"
                    title="Delete message"
                    onClick={() => confirmDelete(item._id)}
                    className="mb-1 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                    style={{ backgroundColor: c.bg }}
                  >
                    <TrashIcon color={c.textSoft} />
                  </button>
                ) : null}
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {candidates.length > 0 ? (
          <div className="shrink-0 rounded-[18px] p-2" style={{ backgroundColor: c.bg }}>
            <Text variant="label" color={c.textSoft} className="block px-1 pb-1">
              People in this room
            </Text>
            <div className="flex flex-col">
              {candidates.map((m) => (
                <button
                  key={m._id}
                  type="button"
                  aria-label={`Tag ${m.name}`}
                  onClick={() => pick(m)}
                  className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-1.5 text-left transition-colors hover:bg-white/5"
                >
                  <Avatar
                    id={m._id}
                    name={m.name}
                    url={m.avatarUrl}
                    size={30}
                    dot={onlineIds.has(m._id) ? palette.lilac : null}
                  />
                  <Text color={c.text}>{m.name}</Text>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <form onSubmit={submit} className="flex shrink-0 items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            aria-label="Message"
            placeholder="Message, or @ to tag someone"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="h-12 min-w-0 flex-1 rounded-full px-4 text-[16px] outline-none placeholder:text-[#C9A9B4]"
            style={{
              border: `1.5px solid ${palette.lilac}`,
              backgroundColor: c.bg,
              color: c.text,
            }}
          />
          <button
            type="submit"
            aria-label="Send"
            title="Send"
            className="inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95"
            style={{ backgroundColor: c.primary, color: c.onPrimary }}
          >
            <svg width={22} height={22} viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 12l16-8-6 16-2-7z"
                stroke={c.onPrimary}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}
