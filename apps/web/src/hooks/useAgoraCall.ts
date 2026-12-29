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
import {
  clearCallMediaSession,
  createCallLifecycleController,
  isMobileDevice,
  syncCallMediaSession,
} from "@/lib/callSession";

export type CallOptions = {
  /** Shown in OS media / lock-screen controls while the call is active. */
  title?: string;
};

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

function friendlyMediaError(err: unknown): string {
  const name = err && typeof err === "object" && "name" in err ? String(err.name) : "";
  const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
  const msg = err instanceof Error ? err.message : "";

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    code === "PERMISSION_DENIED" ||
    /permission/i.test(msg)
  ) {
    return "Allow camera and microphone access in your browser settings, then try again.";
  }
  if (name === "NotFoundError" || code === "DEVICE_NOT_FOUND") {
    return "No camera or microphone was found on this device.";
  }
  if (name === "NotReadableError" || code === "NOT_READABLE") {
    return "Your camera or microphone is in use by another app. Close it and tap Try again.";
  }
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "Video calls require HTTPS. Open R over a secure connection.";
  }
  return "Couldn’t connect to the call.";
}

/**
 * Joins the room's Agora channel via `agora-rtc-sdk-ng` while `enabled` is true.
 * Handles token renewal, audio autoplay & AudioContext interruption recovery,
 * MediaSession integration, mobile background camera pausing, camera switching,
 * and foreground track/connection recovery.
 */
export function useAgoraCall(roomId: Id<"rooms">, enabled: boolean, options?: CallOptions): CallState {
  const title = options?.title;
  const getToken = useAction(api.agora.token);
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const agoraModuleRef = useRef<typeof import("agora-rtc-sdk-ng").default | null>(null);
  const lifecycleRef = useRef<ReturnType<typeof createCallLifecycleController> | null>(null);
  const micTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const camTrackRef = useRef<ICameraVideoTrack | null>(null);
  const camerasRef = useRef<MediaDeviceInfo[]>([]);
  const cameraIndexRef = useRef(0);
  const micOnRef = useRef(true);
  const camOnRef = useRef(true);
  const statusRef = useRef<CallState["status"]>("idle");
  const autoReconnectRef = useRef(false);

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
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    autoReconnectRef.current = false;
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    micOnRef.current = micOn;
  }, [micOn]);

  useEffect(() => {
    camOnRef.current = camOn;
  }, [camOn]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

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

    const createFreshCam = async (AgoraRTC: typeof import("agora-rtc-sdk-ng").default) => {
      const activeCamera = camerasRef.current[cameraIndexRef.current];
      if (activeCamera?.deviceId) {
        try {
          return await AgoraRTC.createCameraVideoTrack({
            cameraId: activeCamera.deviceId,
            encoderConfig: "480p_1",
          });
        } catch {
          // Device ID can rotate after mobile sleep/background; fall back to default front camera.
        }
      }
      return AgoraRTC.createCameraVideoTrack({ facingMode: "user", encoderConfig: "480p_1" });
    };

    const attachTrackEnded = (track: IMicrophoneAudioTrack | ICameraVideoTrack, kind: "audio" | "video") => {
      track.on("track-ended", () => {
        lifecycle.onTrackEnded(kind);
      });
    };

    const recreateMicTrack = async () => {
      const client = clientRef.current;
      const AgoraRTC = agoraModule;
      if (!client || !AgoraRTC) return;
      const prev = micTrackRef.current;
      if (prev) {
        await client.unpublish(prev).catch(() => {});
        prev.close();
        micTrackRef.current = null;
      }
      const freshMic = await AgoraRTC.createMicrophoneAudioTrack();
      await freshMic.setMuted(!micOnRef.current);
      if (cancelled) {
        freshMic.close();
        return;
      }
      attachTrackEnded(freshMic, "audio");
      micTrackRef.current = freshMic;
      await client.publish(freshMic);
    };

    const recreateCamTrack = async () => {
      const client = clientRef.current;
      const AgoraRTC = agoraModule;
      if (!client || !AgoraRTC) return;
      const prev = camTrackRef.current;
      if (prev) {
        await client.unpublish(prev).catch(() => {});
        prev.close();
        camTrackRef.current = null;
      }
      const freshCam = await createFreshCam(AgoraRTC);
      if (cancelled) {
        freshCam.close();
        return;
      }
      attachTrackEnded(freshCam, "video");
      camTrackRef.current = freshCam;
      if (!camOnRef.current) {
        await freshCam.setEnabled(false).catch(() => {});
        setLocalVideoTrack(null);
        return;
      }
      setLocalVideoTrack(freshCam);
      await client.publish(freshCam);
    };

    const lifecycle = createCallLifecycleController({
      isMobile: () => isMobileDevice(),
      isCancelled: () => cancelled,
      isVisible: () => document.visibilityState === "visible",
      isOnline: () => (typeof navigator === "undefined" ? true : navigator.onLine !== false),
      getConnectionState: () => clientRef.current?.connectionState ?? null,
      isMicWanted: () => micOnRef.current,
      isCamWanted: () => camOnRef.current,
      getMicTrack: () => micTrackRef.current,
      getCamTrack: () => camTrackRef.current,
      getRemoteAudioTracks: () =>
        (clientRef.current?.remoteUsers ?? [])
          .filter((user) => user.hasAudio && Boolean(user.audioTrack))
          .map((user) => user.audioTrack!),
      resumeAudioContext: () => {
        agoraModule?.resumeAudioContext();
      },
      onStatusChange: (nextStatus) => setStatus(nextStatus),
      onAudioInterruptedChange: (blocked) => setAutoplayBlocked(blocked),
      onCameraPausedForBackground: (paused) => {
        setLocalVideoTrack(paused ? null : camTrackRef.current);
      },
      recreateMicTrack,
      recreateCamTrack,
      triggerFullReconnect: () => {
        autoReconnectRef.current = true;
        setStatus("reconnecting");
        setAttempt((n) => n + 1);
      },
      onRecoveryError: (e) => {
        setStatus("error");
        setError(friendlyMediaError(e));
      },
    });
    lifecycleRef.current = lifecycle;

    const onAudioContextStateChanged = (currState: string) => {
      lifecycle.onAudioContextStateChanged(currState);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        lifecycle.onHidden();
      } else {
        void lifecycle.recoverForeground();
      }
    };

    const handlePageShow = () => {
      if (document.visibilityState === "visible") {
        void lifecycle.recoverForeground();
      }
    };

    const handleOnline = () => {
      lifecycle.onOnline();
    };

    const start = async () => {
      const preservePrefs = autoReconnectRef.current;
      autoReconnectRef.current = false;
      const wantMic = preservePrefs ? micOnRef.current : true;
      const wantCam = preservePrefs ? camOnRef.current : true;

      try {
        setStatus(preservePrefs ? "reconnecting" : "connecting");
        setError(null);
        setAutoplayBlocked(false);

        const mod = await import("agora-rtc-sdk-ng");
        const AgoraRTC = mod.default;
        agoraModule = AgoraRTC;
        agoraModuleRef.current = AgoraRTC;
        if (cancelled) return;

        AgoraRTC.setLogLevel(3); // warnings + errors only
        AgoraRTC.onAutoplayFailed = () => {
          if (!cancelled) setAutoplayBlocked(true);
        };
        AgoraRTC.on("audio-context-state-changed", onAudioContextStateChanged);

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

        client.on("connection-state-change", (curState, _revState, reason) => {
          lifecycle.onConnectionStateChange(curState, reason);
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

        let micTrack: IMicrophoneAudioTrack;
        let camTrack: ICameraVideoTrack | null = null;

        if (wantCam) {
          [micTrack, camTrack] = await AgoraRTC.createMicrophoneAndCameraTracks(
            undefined,
            { facingMode: "user", encoderConfig: "480p_1" },
          );
        } else {
          micTrack = await AgoraRTC.createMicrophoneAudioTrack();
        }

        if (cancelled) {
          micTrack.close();
          camTrack?.close();
          await client.leave();
          return;
        }

        if (!wantMic) {
          await micTrack.setMuted(true);
        }

        attachTrackEnded(micTrack, "audio");
        if (camTrack) attachTrackEnded(camTrack, "video");

        micTrackRef.current = micTrack;
        camTrackRef.current = camTrack;
        setLocalVideoTrack(camTrack);
        setMicOn(wantMic);
        setCamOn(wantCam);

        // Enumerate cameras for flip support after permission is granted.
        try {
          const cams = await AgoraRTC.getCameras();
          camerasRef.current = cams;
          const activeLabel = camTrack?.getTrackLabel();
          const idx = activeLabel ? cams.findIndex((d) => d.label === activeLabel) : -1;
          cameraIndexRef.current = idx >= 0 ? idx : 0;
          setCanFlipCamera(cams.length > 1);
        } catch {
          setCanFlipCamera(false);
        }

        await client.publish(camTrack ? [micTrack, camTrack] : [micTrack]);
        if (cancelled) return;
        setStatus("connected");

        // If the mobile PWA was already hidden while connecting, immediately release camera capture.
        if (document.visibilityState === "hidden") {
          lifecycle.onHidden();
        }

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
        setStatus("error");
        setMicOn(false);
        setCamOn(false);
        setError(friendlyMediaError(e));
      }
    };

    void start();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("online", handleOnline);

    return () => {
      cancelled = true;
      window.clearInterval(speakerInterval);
      speakers.clear();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("online", handleOnline);
      if (agoraModule) {
        agoraModule.off("audio-context-state-changed", onAudioContextStateChanged);
        agoraModule.onAutoplayFailed = undefined;
      }
      agoraModuleRef.current = null;
      lifecycleRef.current = null;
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
    const nextOn = !micOnRef.current;
    micOnRef.current = nextOn;
    setMicOn(nextOn);
    track.setMuted(!nextOn).catch(() => {});
  }, [retry]);

  const toggleCam = useCallback(() => {
    const track = camTrackRef.current;
    if (!track) {
      if (statusRef.current === "connected" || statusRef.current === "reconnecting") {
        camOnRef.current = true;
        setCamOn(true);
        lifecycleRef.current?.onTrackEnded("video");
        return;
      }
      return retry();
    }

    const nextOn = !camOnRef.current;
    camOnRef.current = nextOn;
    setCamOn(nextOn);
    lifecycleRef.current?.onUserToggledCamera(nextOn);

    if (!nextOn) {
      setLocalVideoTrack(null);
      track.setEnabled(false).catch(() => {});
      return;
    }

    track
      .setEnabled(true)
      .then(async () => {
        if (camTrackRef.current !== track || !camOnRef.current) return;
        const client = clientRef.current;
        if (client && client.connectionState === "CONNECTED" && !client.localTracks.includes(track)) {
          await client.publish(track).catch(() => {});
        }
        setLocalVideoTrack(track);
      })
      .catch(() => {
        lifecycleRef.current?.onTrackEnded("video");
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
    if (camOnRef.current) {
      track.setDevice(nextCam.deviceId).catch(() => {});
    }
  }, []);

  const unlockAudio = useCallback(() => {
    agoraModuleRef.current?.resumeAudioContext();
    const played = new Set<IRemoteAudioTrack>();
    remoteTracks.forEach((entry) => {
      if (entry.audioTrack) {
        entry.audioTrack.play();
        played.add(entry.audioTrack);
      }
    });
    for (const user of clientRef.current?.remoteUsers ?? []) {
      if (user.hasAudio && user.audioTrack && !played.has(user.audioTrack)) {
        user.audioTrack.play();
      }
    }
    setAutoplayBlocked(false);
  }, [remoteTracks]);

  // Keep OS/browser MediaSession synced while the call is active so Android Chrome
  // and desktop browsers recognize an ongoing call and expose lock-screen controls.
  useEffect(() => {
    const active = enabled && (status === "connected" || status === "reconnecting");
    syncCallMediaSession({
      active,
      title,
      micOn,
      camOn,
      handlers: { toggleMic, toggleCam },
    });
  }, [enabled, status, title, micOn, camOn, toggleMic, toggleCam]);

  useEffect(() => () => clearCallMediaSession(), []);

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
    autoplayBlocked,
    unlockAudio,
    retry,
    toggleMic,
    toggleCam,
    flipCamera,
  };
}
