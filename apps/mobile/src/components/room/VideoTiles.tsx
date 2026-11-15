import { darkTheme, palette } from "@r/shared";
import { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { RenderModeType, RtcSurfaceView } from "react-native-agora";
import type { CallState } from "@/hooks/useAgoraCall";
import { Icon } from "../Icon";
import { Avatar, Text } from "../ui";

export type TileMember = { _id: string; name: string; agoraUid: number; isHost: boolean; avatarUrl?: string | null };

const TILE_COLORS = ["#4b2238", "#3a2d52", "#24403e", "#4a3c22"];
const GAP = 8;

/**
 * Picks the column count that gives the biggest tiles. Tiles stay between
 * square and 3:5 portrait, so a phone camera's picture keeps the whole face.
 */
function grid(n: number, width: number, height: number) {
  let best = { w: 0, h: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    let w = (width - GAP * (cols - 1)) / cols;
    let h = (height - GAP * (rows - 1)) / rows;
    if (w > h) w = h;
    if (w / h < 0.6) h = w / 0.6;
    if (w * h > best.w * best.h) best = { w: Math.floor(w), h: Math.floor(h) };
  }
  return best;
}

function Tile({
  member,
  isMe,
  videoOn,
  muted,
  speaking,
  width,
  height,
}: {
  member: TileMember;
  isMe: boolean;
  videoOn: boolean;
  muted: boolean;
  speaking: boolean;
  width: number;
  height: number;
}) {
  const small = width < 120;
  return (
    <View
      accessible
      accessibilityLabel={`${member.name}${isMe ? ", you" : ""}${member.isHost ? ", host" : ""}${muted ? ", muted" : speaking ? ", talking" : ""}`}
      style={{
        width,
        height,
        borderRadius: small ? 16 : 22,
        overflow: "hidden",
        backgroundColor: TILE_COLORS[Math.abs(member.agoraUid) % TILE_COLORS.length],
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {videoOn ? (
        <RtcSurfaceView
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          canvas={{ uid: isMe ? 0 : member.agoraUid, renderMode: RenderModeType.RenderModeHidden }}
          zOrderMediaOverlay
        />
      ) : (
        <Avatar id={member._id} name={member.name} url={member.avatarUrl} size={Math.min(88, Math.round(Math.min(width, height) * 0.42))} />
      )}
      <View
        style={{
          position: "absolute",
          left: 6,
          bottom: 6,
          maxWidth: width - 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          backgroundColor: "rgba(30,13,22,0.6)",
          borderRadius: 10,
          paddingHorizontal: 7,
          paddingVertical: 2,
        }}
      >
        <Text variant="label" color={darkTheme.text} numberOfLines={1} style={{ fontSize: small ? 11 : 12, flexShrink: 1 }}>
          {isMe ? "You" : member.name}
          {member.isHost && !small ? ", host" : ""}
        </Text>
      </View>
      {muted ? (
        <View
          style={{
            position: "absolute",
            top: 6,
            right: 6,
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: "rgba(30,13,22,0.7)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="micOff" size={15} color={darkTheme.text} />
        </View>
      ) : null}
      {speaking ? (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: small ? 16 : 22, borderWidth: 3, borderColor: palette.lilac }}
        />
      ) : null}
    </View>
  );
}

/**
 * Everyone's camera, laid out like a video call: the tiles grow to fill the
 * space they're given, staying portrait-friendly whether it's tall or short.
 */
export function VideoTiles({
  members,
  meId,
  call,
  style,
}: {
  members: TileMember[];
  meId: string;
  call: CallState;
  style?: StyleProp<ViewStyle>;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const remote = new Set(call.remoteUids);
  const { w, h } = grid(members.length, size.width, size.height);
  return (
    <View
      style={style}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== size.width || height !== size.height) setSize({ width, height });
      }}
    >
      {size.width > 0 ? (
        <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: GAP }}>
          {members.map((m) => {
            const isMe = m._id === meId;
            const inCall = isMe ? call.status === "connected" : remote.has(m.agoraUid);
            const uid = isMe ? 0 : m.agoraUid;
            return (
              <Tile
                key={m._id}
                member={m}
                isMe={isMe}
                videoOn={isMe ? call.camOn && inCall : inCall && !call.videoOff.has(uid)}
                muted={isMe ? !call.micOn : inCall && call.audioOff.has(uid)}
                speaking={call.speaking.has(uid)}
                width={w}
                height={h}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
