import { createSpeakerTracker, SPEAKER_INTERVAL_MS } from "@r/shared";
import { useAction } from "convex/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  /** Remote uids whose microphone is muted. */
  audioOff: Set<number>;
  /** Uids talking right now. The local user is uid 0. Muted people never count. */
  speaking: Set<number>;
  micOn: boolean;
  camOn: boolean;
  /** Android won't ask again; the person has to allow access in Settings. */
  blocked: boolean;
  retry: () => void;
  toggleMic: () => void;
  toggleCam: () => void;
  flipCamera: () => void;
};

async function requestAndroidPermissions(): Promise<"granted" | "denied" | "blocked"> {
  if (Platform.OS !== "android") return "granted";
  const result = Object.values(
    await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.CAMERA, PermissionsAndroid.PERMISSIONS.RECORD_AUDIO]),
  );
  if (result.every((r) => r === PermissionsAndroid.RESULTS.GRANTED)) return "granted";
  return result.includes(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) ? "blocked" : "denied";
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
  const [audioOff, setAudioOff] = useState<Set<number>>(new Set());
  const [speaking, setSpeaking] = useState<Set<number>>(new Set());
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const speakers = createSpeakerTracker(setSpeaking);
    let engine: IRtcEngine | null = null;

    const handler: IRtcEngineEventHandler = {
      onJoinChannelSuccess: () => setStatus("connected"),
      onUserJoined: (_c, uid) => setRemoteUids((u) => (u.includes(uid) ? u : [...u, uid])),
      onUserOffline: (_c, uid) => {
        speakers.stop(uid);
        setRemoteUids((u) => u.filter((x) => x !== uid));
      },
      onUserMuteVideo: (_c, uid, muted) =>
        setVideoOff((s) => {
          const next = new Set(s);
          if (muted) next.add(uid);
          else next.delete(uid);
          return next;
        }),
      onUserMuteAudio: (_c, uid, muted) => {
        if (muted) speakers.stop(uid);
        setAudioOff((s) => {
          const next = new Set(s);
          if (muted) next.add(uid);
          else next.delete(uid);
          return next;
        });
      },
      onAudioVolumeIndication: (_c, levels) => {
        for (const { uid, volume } of levels) {
          if ((volume ?? 0) > 30) speakers.hear(uid ?? 0);
        }
      },
      onTokenPrivilegeWillExpire: () => {
        getToken({ roomId })
          .then(({ token }) => engine?.renewToken(token))
          .catch(() => {});
      },
    };

    (async () => {
      try {
        setStatus("connecting");
        setError(null);
        const permission = await requestAndroidPermissions();
        if (cancelled) return;
        setBlocked(permission === "blocked");
        if (permission !== "granted") {
          setStatus("error");
          setMicOn(false);
          setCamOn(false);
          setError(permission === "blocked"
            ? "Allow camera and microphone access in Settings to join the call."
            : "Allow camera and microphone access to join the call.");
          return;
        }
        const { appId, channel, uid, token } = await getToken({ roomId });
        if (cancelled) return;
        engine = createAgoraRtcEngine();
        engineRef.current = engine;
        engine.initialize({ appId, channelProfile: ChannelProfileType.ChannelProfileLiveBroadcasting });
        engine.registerEventHandler(handler);
        engine.enableVideo();
        engine.enableAudioVolumeIndication(SPEAKER_INTERVAL_MS, 3, true);
        engine.setDefaultAudioRouteToSpeakerphone(true);
        engine.startPreview();
        setMicOn(true);
        setCamOn(true);
        engine.joinChannel(token, channel, uid, {
          clientRoleType: ClientRoleType.ClientRoleBroadcaster,
          publishMicrophoneTrack: true,
          publishCameraTrack: true,
          autoSubscribeAudio: true,
          autoSubscribeVideo: true,
        });
      } catch {
        if (cancelled) return;
        setStatus("error");
        setMicOn(false);
        setCamOn(false);
        setError("Couldn’t connect to the call.");
      }
    })();

    return () => {
      cancelled = true;
      if (engine) {
        engine.unregisterEventHandler(handler);
        engine.leaveChannel();
        engine.release();
      }
      speakers.clear();
      engineRef.current = null;
      setRemoteUids([]);
      setAudioOff(new Set());
      setVideoOff(new Set());
      setStatus("idle");
    };
  }, [enabled, roomId, getToken, attempt]);

  // Without a working call the controls retry it instead of pretending to toggle.
  const toggleMic = useCallback(() => {
    if (!engineRef.current) return retry();
    setMicOn((on) => {
      engineRef.current?.muteLocalAudioStream(on);
      return !on;
    });
  }, [retry]);

  const toggleCam = useCallback(() => {
    if (!engineRef.current) return retry();
    setCamOn((on) => {
      engineRef.current?.muteLocalVideoStream(on);
      engineRef.current?.enableLocalVideo(!on);
      return !on;
    });
  }, [retry]);

  const flipCamera = useCallback(() => {
    engineRef.current?.switchCamera();
  }, []);

  // Volume is still measured while muted, so a muted mic must not light up.
  const talking = useMemo(
    () => new Set([...speaking].filter((uid) => (uid === 0 ? micOn : !audioOff.has(uid)))),
    [speaking, micOn, audioOff],
  );

  return { status, error, remoteUids, videoOff, audioOff, speaking: talking, micOn, camOn, blocked, retry, toggleMic, toggleCam, flipCamera };
}
