"use client";

import { darkTheme, palette } from "@r/shared";
import type { ICameraVideoTrack, IRemoteVideoTrack } from "agora-rtc-sdk-ng";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CallState } from "@/hooks/useAgoraCall";
import { Icon } from "../Icon";
import { Avatar, Text } from "../ui";

export type TileMember = {
  _id: string;
  name: string;
  agoraUid: number;
  isHost: boolean;
  avatarUrl?: string | null;
};

const TILE_COLORS = ["#4b2238", "#3a2d52", "#24403e", "#4a3c22"];
const GAP = 8;

/**
 * Picks the column count that gives the biggest tiles.
 * Portrait-friendly on narrow viewports (square to 3:5), and allows up to 4:3
 * landscape on wider desktop/tablet containers so webcams fill space cleanly.
 */
function grid(n: number, width: number, height: number) {
  if (n <= 0 || width <= 0 || height <= 0) return { w: 0, h: 0 };
  const maxAspect = width >= 640 ? 4 / 3 : 1;
  const minAspect = 0.6;
  let best = { w: 0, h: 0 };

  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    let w = (width - GAP * (cols - 1)) / cols;
    let h = (height - GAP * (rows - 1)) / rows;
    if (w / h > maxAspect) w = h * maxAspect;
    if (w / h < minAspect) h = w / minAspect;
    if (w * h > best.w * best.h) {
      best = { w: Math.floor(w), h: Math.floor(h) };
    }
  }
  return best;
}

function Tile({
  member,
  isMe,
  videoOn,
  videoTrack,
  muted,
  speaking,
  width,
  height,
}: {
  member: TileMember;
  isMe: boolean;
  videoOn: boolean;
  videoTrack: ICameraVideoTrack | IRemoteVideoTrack | null | undefined;
  muted: boolean;
  speaking: boolean;
  width: number;
  height: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const small = width < 120;
  const radius = small ? 16 : 22;
  const showVideo = videoOn && Boolean(videoTrack);

  useEffect(() => {
    const el = containerRef.current;
    if (!showVideo || !videoTrack || !el) return;

    videoTrack.play(el, { fit: "cover", mirror: isMe });

    return () => {
      // Only stop remote video elements on unmount/change; local camera track
      // lifecycle is owned by useAgoraCall and re-parents cleanly via play(el).
      if (!isMe) {
        try {
          videoTrack.stop();
        } catch {
          // Track may already be closed during call teardown.
        }
      }
    };
  }, [showVideo, videoTrack, isMe]);

  const activeSpeaking = !muted && speaking;

  return (
    <div
      role="group"
      aria-label={`${member.name}${isMe ? ", you" : ""}${member.isHost ? ", host" : ""}${
        muted ? ", muted" : activeSpeaking ? ", talking" : ""
      }`}
      className="relative flex shrink-0 items-center justify-center overflow-hidden select-none"
      style={{
        width,
        height,
        borderRadius: radius,
        backgroundColor: TILE_COLORS[Math.abs(member.agoraUid) % TILE_COLORS.length],
      }}
    >
      {showVideo ? (
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      ) : (
        <Avatar
          id={member._id}
          name={member.name}
          url={member.avatarUrl}
          size={Math.min(88, Math.max(36, Math.round(Math.min(width, height) * 0.42)))}
        />
      )}

      <div
        className="pointer-events-none absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-[10px] px-[7px] py-0.5"
        style={{
          maxWidth: Math.max(40, width - 12),
          backgroundColor: "rgba(30,13,22,0.65)",
        }}
      >
        <Text
          variant="label"
          color={darkTheme.text}
          className="truncate"
          style={{ fontSize: small ? 11 : 12, lineHeight: small ? "15px" : "17px" }}
        >
          {isMe ? "You" : member.name}
          {member.isHost && !small ? ", host" : ""}
        </Text>
      </div>

      {muted ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-1.5 flex h-[26px] w-[26px] items-center justify-center rounded-full"
          style={{ backgroundColor: "rgba(30,13,22,0.72)" }}
        >
          <Icon name="micOff" size={15} color={darkTheme.text} />
        </div>
      ) : null}

      {activeSpeaking ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity"
          style={{
            borderRadius: radius,
            border: `3px solid ${palette.lilac}`,
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Everyone's camera, laid out like a video call: tiles grow to fill the
 * space they're given, portrait-friendly on phones and clean on desktop.
 */
export function VideoTiles({
  members,
  meId,
  call,
  className = "",
  style,
}: {
  members: TileMember[];
  meId: string;
  call: CallState;
  className?: string;
  style?: CSSProperties;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const update = (w: number, h: number) => {
      const nextW = Math.floor(w);
      const nextH = Math.floor(h);
      setSize((prev) => (prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }));
    };

    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      update(rect.width, rect.height);
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      update(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const remote = new Set(call.remoteUids);
  const { w, h } = grid(members.length, size.width, size.height);

  return (
    <div ref={wrapRef} className={`relative w-full ${className}`} style={style}>
      {w > 0 && h > 0 ? (
        <div
          className="flex h-full w-full flex-wrap content-center items-center justify-center"
          style={{ gap: GAP }}
        >
          {members.map((m) => {
            const isMe = m._id === meId;
            const inCall = isMe
              ? call.status === "connected" || call.status === "reconnecting"
              : remote.has(m.agoraUid);
            const uid = isMe ? 0 : m.agoraUid;
            const videoTrack = isMe
              ? call.localVideoTrack
              : call.remoteTracks.get(m.agoraUid)?.videoTrack;
            const videoOn = isMe
              ? call.camOn && Boolean(call.localVideoTrack)
              : inCall && !call.videoOff.has(uid) && Boolean(videoTrack);
            const muted = isMe ? !call.micOn : inCall && call.audioOff.has(uid);
            const speaking = !muted && call.speaking.has(uid);

            return (
              <Tile
                key={m._id}
                member={m}
                isMe={isMe}
                videoOn={videoOn}
                videoTrack={videoTrack}
                muted={muted}
                speaking={speaking}
                width={w}
                height={h}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
