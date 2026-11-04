import { useAction } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { PermissionsAndroid, Platform } from "react-native";
import {
  ChannelProfileType,
  ClientRoleType,
  createAgoraRtcEngine,
  type IRtcEngine,
  type IRtcEngineEventHandler,
} from "react-native-agora";
import { api, type Id } from "@/lib/api";

export type CallState = {
  status: "idle" | "connecting" | "connected" | "error";
  error: string | null;
  remoteUids: number[];
  /** Remote uids whose camera is off. */
  videoOff: Set<number>;
  /** Uids currently talking. The local user is uid 0. */
  speaking: Set<number>;
  micOn: boolean;
  camOn: boolean;
  toggleMic: () => void;
  toggleCam: () => void;
  flipCamera: () => void;
};

async function requestAndroidPermissions() {
  if (Platform.OS !== "android") return true;
  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.CAMERA,
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  ]);
  return Object.values(result).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
}

/**
 * Joins the room's Agora channel while `enabled` is true. The call lives with the
 * room screen, not the card deck, so swiping never interrupts audio or video.
 */
export function useAgoraCall(roomId: Id<"rooms">, enabled: boolean): CallState {
  const getToken = useAction(api.agora.token);
  const engineRef = useRef<IRtcEngine | null>(null);
  const [status, setStatus] = useState<CallState["status"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const [remoteUids, setRemoteUids] = useState<number[]>([]);
  const [videoOff, setVideoOff] = useState<Set<number>>(new Set());
  const [speaking, setSpeaking] = useState<Set<number>>(new Set());
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let engine: IRtcEngine | null = null;

    const handler: IRtcEngineEventHandler = {
      onJoinChannelSuccess: () => setStatus("connected"),
      onUserJoined: (_c, uid) => setRemoteUids((u) => (u.includes(uid) ? u : [...u, uid])),
      onUserOffline: (_c, uid) => setRemoteUids((u) => u.filter((x) => x !== uid)),
      onUserMuteVideo: (_c, uid, muted) =>
        setVideoOff((s) => {
          const next = new Set(s);
          if (muted) next.add(uid);
          else next.delete(uid);
          return next;
        }),
      onAudioVolumeIndication: (_c, speakers) =>
        setSpeaking(new Set(speakers.filter((s) => (s.volume ?? 0) > 30).map((s) => s.uid ?? 0))),
      onTokenPrivilegeWillExpire: () => {
        getToken({ roomId })
          .then(({ token }) => engine?.renewToken(token))
          .catch(() => {});
      },
    };

    (async () => {
      try {
        setStatus("connecting");
        if (!(await requestAndroidPermissions())) throw new Error("Allow camera and microphone access to join the call.");
        const { appId, channel, uid, token } = await getToken({ roomId });
        if (cancelled) return;
        engine = createAgoraRtcEngine();
        engineRef.current = engine;
        engine.initialize({ appId, channelProfile: ChannelProfileType.ChannelProfileLiveBroadcasting });
        engine.registerEventHandler(handler);
        engine.enableVideo();
        engine.enableAudioVolumeIndication(400, 3, true);
        engine.setDefaultAudioRouteToSpeakerphone(true);
        engine.startPreview();
        engine.joinChannel(token, channel, uid, {
          clientRoleType: ClientRoleType.ClientRoleBroadcaster,
          publishMicrophoneTrack: true,
          publishCameraTrack: true,
          autoSubscribeAudio: true,
          autoSubscribeVideo: true,
        });
      } catch (e) {
        setStatus("error");
        setError(e instanceof Error ? e.message : "Couldn't connect the call.");
      }
    })();

    return () => {
      cancelled = true;
      if (engine) {
        engine.unregisterEventHandler(handler);
        engine.leaveChannel();
        engine.release();
      }
      engineRef.current = null;
      setRemoteUids([]);
      setStatus("idle");
    };
  }, [enabled, roomId, getToken]);

  const toggleMic = useCallback(() => {
    setMicOn((on) => {
      engineRef.current?.muteLocalAudioStream(on);
      return !on;
    });
  }, []);

  const toggleCam = useCallback(() => {
    setCamOn((on) => {
      engineRef.current?.muteLocalVideoStream(on);
      engineRef.current?.enableLocalVideo(!on);
      return !on;
    });
  }, []);

  const flipCamera = useCallback(() => {
    engineRef.current?.switchCamera();
  }, []);

  return { status, error, remoteUids, videoOff, speaking, micOn, camOn, toggleMic, toggleCam, flipCamera };
}
