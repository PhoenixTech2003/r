"use client";

import type {
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
  IRemoteAudioTrack,
  IRemoteVideoTrack,
} from "agora-rtc-sdk-ng";
import { createSpeakerTracker, SPEAKER_INTERVAL_MS } from "@r/shared";
import { useAction } from "convex/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type Id } from "@/lib/api";

export type RemoteTrackEntry = {
  videoTrack?: IRemoteVideoTrack;
  audioTrack?: IRemoteAudioTrack;
};

export type CallState = {
  status: "idle" | "connecting" | "connected" | "reconnecting" | "error";
  error: string | null;
  remoteUids: number[];
  /** Remote uids whose camera is off. */
  videoOff: Set<number>;
  /** Remote uids whose microphone is muted. */
  audioOff: Set<number>;
  /** Uids talking right now. The local user is uid 0. Muted people never count. */
  speaking: Set<number>;
  localVideoTrack: ICameraVideoTrack | null;
  remoteTracks: Map<number, RemoteTrackEntry>;
  micOn: boolean;
  camOn: boolean;
  canFlipCamera: boolean;
  /** True when the browser blocked camera/mic permissions permanently until changed in settings. */
  blocked: boolean;
  /** True when iOS/browser autoplay policy blocked remote audio until a user tap. */
  autoplayBlocked: boolean;
  unlockAudio: () => void;
  retry: () => void;
  toggleMic: () => void;
  toggleCam: () => void;
  flipCamera: () => void;
};

// Agora audio tracks return a normalized level between 0 and 1.
const SPEECH_LEVEL = 0.6;

function friendlyMediaError(err: unknown): { message: string; blocked: boolean } {
  const name = err && typeof err === "object" && "name" in err ? String(err.name) : "";
  const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
  const msg = err instanceof Error ? err.message : "";

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    code === "PERMISSION_DENIED" ||
    /permission/i.test(msg)
  ) {
    return {
      message:
        "Camera and microphone access is blocked. Allow camera and microphone for R in your browser or iOS Safari settings, then tap Try again.",
      blocked: true,
    };
  }
  if (name === "NotFoundError" || code === "DEVICE_NOT_FOUND") {
    return {
      message: "No camera or microphone was found on this device.",
      blocked: false,
    };
  }
  if (name === "NotReadableError" || code === "NOT_READABLE") {
    return {
      message: "Your camera or microphone is in use by another app. Close it and tap Try again.",
      blocked: false,
    };
  }
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return {
      message: "Video calls require HTTPS. Open R over a secure connection.",
      blocked: false,
    };
  }
  return {
    message: msg || "Couldn't connect the call.",
    blocked: false,
  };
}

/**
 * Joins the room's Agora channel via `agora-rtc-sdk-ng` while `enabled` is true.
 * Handles token renewal, audio autoplay unlock, camera switching, and iOS Safari
 * background/app-switch track recovery.
 */
export function useAgoraCall(roomId: Id<"rooms">, enabled: boolean): CallState {
  const getToken = useAction(api.agora.token);
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const micTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const camTrackRef = useRef<ICameraVideoTrack | null>(null);
  const camerasRef = useRef<MediaDeviceInfo[]>([]);
  const cameraIndexRef = useRef(0);
  const micOnRef = useRef(true);
  const camOnRef = useRef(true);

  const [status, setStatus] = useState<CallState["status"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const [remoteUids, setRemoteUids] = useState<number[]>([]);
  const [videoOff, setVideoOff] = useState<Set<number>>(new Set());
  const [audioOff, setAudioOff] = useState<Set<number>>(new Set());
  const [speaking, setSpeaking] = useState<Set<number>>(new Set());
  const [localVideoTrack, setLocalVideoTrack] = useState<ICameraVideoTrack | null>(null);
  const [remoteTracks, setRemoteTracks] = useState<Map<number, RemoteTrackEntry>>(new Map());
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [canFlipCamera, setCanFlipCamera] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    micOnRef.current = micOn;
  }, [micOn]);

  useEffect(() => {
    camOnRef.current = camOn;
  }, [camOn]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const speakers = createSpeakerTracker(setSpeaking);
    let speakerInterval: number | undefined;
    let localClient: IAgoraRTCClient | null = null;
    let agoraModule: typeof import("agora-rtc-sdk-ng").default | null = null;

    const cleanupTracks = () => {
      micTrackRef.current?.stop();
      micTrackRef.current?.close();
      micTrackRef.current = null;
      camTrackRef.current?.stop();
      camTrackRef.current?.close();
      camTrackRef.current = null;
      setLocalVideoTrack(null);
    };

    const handleVisibilityRecovery = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      const client = clientRef.current;
      const AgoraRTC = agoraModule;
      if (!client || !AgoraRTC || client.connectionState !== "CONNECTED") return;

      const micTrack = micTrackRef.current;
      const camTrack = camTrackRef.current;
      const micDead = micTrack ? micTrack.getMediaStreamTrack().readyState === "ended" : false;
      const camDead = camTrack ? camTrack.getMediaStreamTrack().readyState === "ended" : false;

      if (!micDead && !camDead) return;

      // iOS Safari can end camera/mic tracks when backgrounded or locked; re-acquire cleanly.
      setStatus("reconnecting");
      try {
        if (micDead && micTrack) {
          await client.unpublish(micTrack).catch(() => {});
          micTrack.close();
          const freshMic = await AgoraRTC.createMicrophoneAudioTrack();
          await freshMic.setMuted(!micOnRef.current);
          if (cancelled) {
            freshMic.close();
            return;
          }
          micTrackRef.current = freshMic;
          await client.publish(freshMic);
        }
        if (camDead && camTrack) {
          await client.unpublish(camTrack).catch(() => {});
          camTrack.close();
          const freshCam = await AgoraRTC.createCameraVideoTrack({
            facingMode: "user",
            encoderConfig: "480p_1",
          });
          await freshCam.setMuted(!camOnRef.current);
          if (cancelled) {
            freshCam.close();
            return;
          }
          camTrackRef.current = freshCam;
          setLocalVideoTrack(freshCam);
          await client.publish(freshCam);
        }
        if (!cancelled) setStatus("connected");
      } catch (e) {
        if (!cancelled) {
          const parsed = friendlyMediaError(e);
          setStatus("error");
          setBlocked(parsed.blocked);
          setError(parsed.message);
        }
      }
    };

    const start = async () => {
      try {
        setStatus("connecting");
        setError(null);
        setBlocked(false);
        setAutoplayBlocked(false);

        const mod = await import("agora-rtc-sdk-ng");
        const AgoraRTC = mod.default;
        agoraModule = AgoraRTC;
        if (cancelled) return;

        AgoraRTC.setLogLevel(3); // warnings + errors only
        AgoraRTC.onAutoplayFailed = () => {
          if (!cancelled) setAutoplayBlocked(true);
        };

        const { appId, channel, uid, token } = await getToken({ roomId });
        if (cancelled) return;

        const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
        await client.setClientRole("host");
        localClient = client;
        clientRef.current = client;

        client.on("user-joined", (user: IAgoraRTCRemoteUser) => {
          const numUid = Number(user.uid);
          setRemoteUids((u) => (u.includes(numUid) ? u : [...u, numUid]));
          setVideoOff((s) => {
            const next = new Set(s);
            if (!user.hasVideo) next.add(numUid);
            return next;
          });
          setAudioOff((s) => {
            const next = new Set(s);
            if (!user.hasAudio) next.add(numUid);
            return next;
          });
        });

        client.on("user-left", (user: IAgoraRTCRemoteUser) => {
          const numUid = Number(user.uid);
          speakers.stop(numUid);
          setRemoteUids((u) => u.filter((x) => x !== numUid));
          setRemoteTracks((prev) => {
            const next = new Map(prev);
            next.delete(numUid);
            return next;
          });
          setVideoOff((s) => {
            const next = new Set(s);
            next.delete(numUid);
            return next;
          });
          setAudioOff((s) => {
            const next = new Set(s);
            next.delete(numUid);
            return next;
          });
        });

        client.on("user-published", async (user: IAgoraRTCRemoteUser, mediaType: "audio" | "video") => {
          await client.subscribe(user, mediaType);
          if (cancelled) return;
          const numUid = Number(user.uid);
          setRemoteUids((u) => (u.includes(numUid) ? u : [...u, numUid]));

          if (mediaType === "video") {
            setVideoOff((s) => {
              const next = new Set(s);
              next.delete(numUid);
              return next;
            });
            setRemoteTracks((prev) => {
              const next = new Map(prev);
              const existing = next.get(numUid) ?? {};
              next.set(numUid, { ...existing, videoTrack: user.videoTrack });
              return next;
            });
          } else if (mediaType === "audio") {
            setAudioOff((s) => {
              const next = new Set(s);
              next.delete(numUid);
              return next;
            });
            user.audioTrack?.play();
            setRemoteTracks((prev) => {
              const next = new Map(prev);
              const existing = next.get(numUid) ?? {};
              next.set(numUid, { ...existing, audioTrack: user.audioTrack });
              return next;
            });
          }
        });

        client.on("user-unpublished", (user: IAgoraRTCRemoteUser, mediaType: "audio" | "video") => {
          const numUid = Number(user.uid);
          if (mediaType === "video") {
            setVideoOff((s) => new Set(s).add(numUid));
            setRemoteTracks((prev) => {
              const next = new Map(prev);
              const existing = next.get(numUid);
              if (existing) next.set(numUid, { ...existing, videoTrack: undefined });
              return next;
            });
          } else if (mediaType === "audio") {
            speakers.stop(numUid);
            setAudioOff((s) => new Set(s).add(numUid));
          }
        });

        client.on("user-info-updated", (remoteUid, msg) => {
          const numUid = Number(remoteUid);
          if (msg === "mute-audio") {
            speakers.stop(numUid);
            setAudioOff((s) => new Set(s).add(numUid));
          }
          if (msg === "unmute-audio") {
            setAudioOff((s) => {
              const next = new Set(s);
              next.delete(numUid);
              return next;
            });
          }
          if (msg === "mute-video") setVideoOff((s) => new Set(s).add(numUid));
          if (msg === "unmute-video") {
            setVideoOff((s) => {
              const next = new Set(s);
              next.delete(numUid);
              return next;
            });
          }
        });

        client.on("connection-state-change", (curState) => {
          if (cancelled) return;
          if (curState === "RECONNECTING") setStatus("reconnecting");
          else if (curState === "CONNECTED") setStatus("connected");
        });

        client.on("token-privilege-will-expire", () => {
          getToken({ roomId })
            .then(({ token: fresh }) => client.renewToken(fresh))
            .catch(() => {});
        });

        await client.join(appId, channel, token, uid);
        if (cancelled) {
          await client.leave();
          return;
        }

        const [micTrack, camTrack] = await AgoraRTC.createMicrophoneAndCameraTracks(
          undefined,
          { facingMode: "user", encoderConfig: "480p_1" },
        );
        if (cancelled) {
          micTrack.close();
          camTrack.close();
          await client.leave();
          return;
        }

        micTrackRef.current = micTrack;
        camTrackRef.current = camTrack;
        setLocalVideoTrack(camTrack);
        setMicOn(true);
        setCamOn(true);

        // Enumerate cameras for flip support after permission is granted.
        try {
          const cams = await AgoraRTC.getCameras();
          camerasRef.current = cams;
          const activeLabel = camTrack.getTrackLabel();
          const idx = cams.findIndex((d) => d.label === activeLabel);
          cameraIndexRef.current = idx >= 0 ? idx : 0;
          setCanFlipCamera(cams.length > 1);
        } catch {
          setCanFlipCamera(false);
        }

        await client.publish([micTrack, camTrack]);
        if (cancelled) return;
        setStatus("connected");

        // The client's volume-indicator only fires every two seconds. Read the
        // current tracks so joins and replacement microphones work immediately.
        speakerInterval = window.setInterval(() => {
          if (client.connectionState !== "CONNECTED") return;
          if (micOnRef.current && (micTrackRef.current?.getVolumeLevel() ?? 0) > SPEECH_LEVEL) {
            speakers.hear(0);
          }
          for (const user of client.remoteUsers) {
            if (user.hasAudio && (user.audioTrack?.getVolumeLevel() ?? 0) > SPEECH_LEVEL) {
              speakers.hear(Number(user.uid));
            }
          }
        }, SPEAKER_INTERVAL_MS);
      } catch (e) {
        if (cancelled) return;
        cleanupTracks();
        const parsed = friendlyMediaError(e);
        setStatus("error");
        setMicOn(false);
        setCamOn(false);
        setBlocked(parsed.blocked);
        setError(parsed.message);
      }
    };

    void start();
    document.addEventListener("visibilitychange", handleVisibilityRecovery);

    return () => {
      cancelled = true;
      window.clearInterval(speakerInterval);
      speakers.clear();
      document.removeEventListener("visibilitychange", handleVisibilityRecovery);
      cleanupTracks();
      if (localClient) {
        localClient.removeAllListeners();
        localClient.leave().catch(() => {});
      }
      clientRef.current = null;
      setRemoteUids([]);
      setRemoteTracks(new Map());
      setAudioOff(new Set());
      setVideoOff(new Set());
      setStatus("idle");
    };
  }, [enabled, roomId, getToken, attempt]);

  const toggleMic = useCallback(() => {
    const track = micTrackRef.current;
    if (!track) return retry();
    setMicOn((on) => {
      track.setMuted(on).catch(() => {});
      return !on;
    });
  }, [retry]);

  const toggleCam = useCallback(() => {
    const track = camTrackRef.current;
    if (!track) return retry();
    setCamOn((on) => {
      track.setMuted(on).catch(() => {});
      return !on;
    });
  }, [retry]);

  const flipCamera = useCallback(() => {
    const track = camTrackRef.current;
    const cams = camerasRef.current;
    if (!track || cams.length < 2) return;
    const nextIdx = (cameraIndexRef.current + 1) % cams.length;
    const nextCam = cams[nextIdx];
    if (!nextCam) return;
    cameraIndexRef.current = nextIdx;
    track.setDevice(nextCam.deviceId).catch(() => {});
  }, []);

  const unlockAudio = useCallback(() => {
    remoteTracks.forEach((entry) => {
      entry.audioTrack?.play();
    });
    setAutoplayBlocked(false);
  }, [remoteTracks]);

  // Volume is still measured while muted, so a muted mic must not light up.
  const talking = useMemo(
    () => new Set([...speaking].filter((uid) => (uid === 0 ? micOn : !audioOff.has(uid)))),
    [speaking, micOn, audioOff],
  );

  return {
    status,
    error,
    remoteUids,
    videoOff,
    audioOff,
    speaking: talking,
    localVideoTrack,
    remoteTracks,
    micOn,
    camOn,
    canFlipCamera,
    blocked,
    autoplayBlocked,
    unlockAudio,
    retry,
    toggleMic,
    toggleCam,
    flipCamera,
  };
}
