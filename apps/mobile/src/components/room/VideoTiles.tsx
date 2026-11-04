import { darkTheme, fonts, palette } from "@r/shared";
import { Text as RNText, View } from "react-native";
import { RenderModeType, RtcSurfaceView } from "react-native-agora";
import type { CallState } from "@/hooks/useAgoraCall";
import { Text } from "../ui";

export type TileMember = { _id: string; name: string; agoraUid: number; isHost: boolean };

const GRADIENT_COLORS = ["#4b2238", "#3a2d52", "#24403e", "#4a3c22"];

function Tile({
  member,
  uid,
  isMe,
  videoOn,
  speaking,
  height,
  compact,
}: {
  member: TileMember;
  uid: number;
  isMe: boolean;
  videoOn: boolean;
  speaking: boolean;
  height: number;
  compact?: boolean;
}) {
  const idx = Math.abs(member.agoraUid) % GRADIENT_COLORS.length;
  return (
    <View
      accessibilityLabel={`${member.name}${member.isHost ? ", host" : ""}${speaking ? ", talking" : ""}`}
      style={{
        flex: 1,
        height,
        borderRadius: compact ? 14 : 18,
        overflow: "hidden",
        backgroundColor: GRADIENT_COLORS[idx],
        borderWidth: speaking ? 3 : 0,
        borderColor: palette.lilac,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {videoOn ? (
        <RtcSurfaceView
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          canvas={{ uid: isMe ? 0 : uid, renderMode: RenderModeType.RenderModeHidden }}
          zOrderMediaOverlay
        />
      ) : (
        <RNText style={{ fontFamily: fonts.display, fontSize: compact ? 24 : 34, color: darkTheme.text }}>
          {member.name.slice(0, 1).toUpperCase()}
        </RNText>
      )}
      {!compact ? (
        <Text variant="label" color={darkTheme.text} style={{ position: "absolute", left: 10, bottom: 8, fontSize: 12 }}>
          {member.name}
          {isMe ? " (you)" : ""}
          {member.isHost ? " · host" : ""}
        </Text>
      ) : null}
    </View>
  );
}

/** Two-by-two grid of call tiles, or a single compact row when the chat is open. */
export function VideoTiles({
  members,
  meId,
  call,
  compact,
}: {
  members: TileMember[];
  meId: string;
  call: CallState;
  compact?: boolean;
}) {
  const remote = new Set(call.remoteUids);
  const tiles = members.map((m) => {
    const isMe = m._id === meId;
    const inCall = isMe || remote.has(m.agoraUid);
    const videoOn = isMe ? call.camOn && call.status === "connected" : inCall && !call.videoOff.has(m.agoraUid);
    const speaking = call.speaking.has(isMe ? 0 : m.agoraUid);
    return { m, isMe, videoOn, speaking };
  });
  const height = compact ? 70 : 112;
  const rows = compact ? [tiles] : [tiles.slice(0, 2), tiles.slice(2, 4)].filter((r) => r.length);
  return (
    <View style={{ gap: compact ? 6 : 8 }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: "row", gap: compact ? 6 : 8 }}>
          {row.map((t) => (
            <Tile
              key={t.m._id}
              member={t.m}
              uid={t.m.agoraUid}
              isMe={t.isMe}
              videoOn={t.videoOn}
              speaking={t.speaking}
              height={height}
              compact={compact}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
