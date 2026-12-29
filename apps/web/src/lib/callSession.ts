export type CallMediaSessionAction = "togglemicrophone" | "togglecamera" | "hangup";

export type MediaSessionLike = {
  metadata: MediaMetadata | null;
  playbackState: MediaSessionPlaybackState;
  setActionHandler: (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => void;
  setMicrophoneActive?: (active: boolean) => Promise<void> | void;
  setCameraActive?: (active: boolean) => Promise<void> | void;
};

export type CallMediaSessionHandlers = {
  toggleMic?: () => void;
  toggleCam?: () => void;
  hangup?: () => void;
};

export type CallMediaSessionOptions = {
  active: boolean;
  title?: string;
  micOn: boolean;
  camOn: boolean;
  handlers?: CallMediaSessionHandlers;
  session?: MediaSessionLike | null;
};

export type LocalTrackLike = {
  getMediaStreamTrack: () => { readyState: string } | undefined;
};

export type LocalVideoTrackLike = LocalTrackLike & {
  setEnabled: (enabled: boolean) => Promise<void>;
};

export type RemoteAudioTrackLike = {
  isPlaying?: boolean;
  play: () => void;
};

export type CallLifecycleDeps = {
  isMobile: () => boolean;
  isCancelled: () => boolean;
  isVisible: () => boolean;
  isOnline: () => boolean;
  getConnectionState: () => string | null;
  isMicWanted: () => boolean;
  isCamWanted: () => boolean;
  getMicTrack: () => LocalTrackLike | null;
  getCamTrack: () => LocalVideoTrackLike | null;
  getRemoteAudioTracks: () => RemoteAudioTrackLike[];
  resumeAudioContext: () => void;
  onStatusChange: (status: "connected" | "reconnecting") => void;
  onAudioInterruptedChange: (blocked: boolean) => void;
  onCameraPausedForBackground: (paused: boolean) => void;
  recreateMicTrack: () => Promise<void>;
  recreateCamTrack: () => Promise<void>;
  triggerFullReconnect: () => void;
  onRecoveryError: (err: unknown) => void;
};

const CALL_ARTWORK: MediaImage[] = [
  { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
];

const CONFERENCING_ACTIONS: CallMediaSessionAction[] = ["togglemicrophone", "togglecamera", "hangup"];

function getDefaultMediaSession(): MediaSessionLike | null {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return null;
  return navigator.mediaSession as unknown as MediaSessionLike;
}

function safeSetActionHandler(
  session: MediaSessionLike,
  action: CallMediaSessionAction,
  handler: MediaSessionActionHandler | null,
) {
  try {
    // Conferencing actions are supported by Chrome/Edge/Android Chrome and throw TypeError elsewhere.
    session.setActionHandler(action as unknown as MediaSessionAction, handler);
  } catch {
    // Ignore unsupported actions cleanly.
  }
}

function safeCallOptional(fn: ((active: boolean) => Promise<void> | void) | undefined, value: boolean) {
  if (typeof fn !== "function") return;
  try {
    const result = fn(value);
    if (result && typeof result.catch === "function") {
      result.catch(() => {});
    }
  } catch {
    // Ignore browsers that throw on unsupported state updates.
  }
}

/**
 * Keeps the OS/browser MediaSession in sync with an active call.
 * On Android Chrome and desktop browsers this signals an active call session,
 * helps preserve background audio, and exposes hardware/lock-screen controls.
 */
export function syncCallMediaSession({
  active,
  title,
  micOn,
  camOn,
  handlers,
  session = getDefaultMediaSession(),
}: CallMediaSessionOptions) {
  if (!session) return;
  if (!active) {
    clearCallMediaSession(session);
    return;
  }

  if (typeof MediaMetadata !== "undefined") {
    try {
      session.metadata = new MediaMetadata({
        title: title?.trim() || "Live call",
        artist: "R",
        artwork: CALL_ARTWORK,
      });
    } catch {
      // Ignore environments with a partial MediaMetadata implementation.
    }
  }

  try {
    session.playbackState = "playing";
  } catch {
    // Ignore read-only playbackState implementations.
  }

  safeCallOptional(session.setMicrophoneActive?.bind(session), micOn);
  safeCallOptional(session.setCameraActive?.bind(session), camOn);

  safeSetActionHandler(session, "togglemicrophone", handlers?.toggleMic ? () => handlers.toggleMic?.() : null);
  safeSetActionHandler(session, "togglecamera", handlers?.toggleCam ? () => handlers.toggleCam?.() : null);
  safeSetActionHandler(session, "hangup", handlers?.hangup ? () => handlers.hangup?.() : null);
}

/** Clears MediaSession metadata, active states, and conferencing handlers when a call ends. */
export function clearCallMediaSession(session: MediaSessionLike | null = getDefaultMediaSession()) {
  if (!session) return;
  for (const action of CONFERENCING_ACTIONS) {
    safeSetActionHandler(session, action, null);
  }
  safeCallOptional(session.setMicrophoneActive?.bind(session), false);
  safeCallOptional(session.setCameraActive?.bind(session), false);
  try {
    session.playbackState = "none";
  } catch {
    // Ignore read-only playbackState implementations.
  }
  try {
    session.metadata = null;
  } catch {
    // Ignore read-only metadata implementations.
  }
}

/**
 * Returns true on touch/mobile devices where backgrounding a PWA suspends camera
 * capture and pausing video helps keep audio alive and avoids frozen frames.
 */
export function isMobileDevice(
  win: Pick<Window, "matchMedia"> | undefined = typeof window !== "undefined" ? window : undefined,
  userAgent: string = typeof navigator !== "undefined" ? navigator.userAgent : "",
): boolean {
  if (win && typeof win.matchMedia === "function") {
    try {
      if (win.matchMedia("(pointer: coarse)").matches) return true;
      if (win.matchMedia("(pointer: fine)").matches) return false;
    } catch {
      // Fall through to UA heuristic.
    }
  }
  return /iPhone|iPad|iPod|Android/i.test(userAgent);
}

/**
 * Coordinates mobile background camera pause, OS audio-context interruption recovery,
 * dead local-track re-acquisition, remote audio replay, and full reconnect after
 * background disconnects.
 */
export function createCallLifecycleController(deps: CallLifecycleDeps) {
  let camPausedForBackground = false;
  let camPausePromise: Promise<void> | null = null;
  let micEnded = false;
  let camEnded = false;
  let needsReconnect = false;
  let pendingForegroundRecovery = false;
  let audioContextInterrupted = false;
  let inFlightRecovery: Promise<void> | null = null;

  const resumeRemoteAudio = () => {
    try {
      deps.resumeAudioContext();
    } catch {
      // Ignore if SDK audio context isn't initialized yet.
    }
    for (const track of deps.getRemoteAudioTracks()) {
      if (track.isPlaying === false || audioContextInterrupted) {
        try {
          track.play();
        } catch {
          // Autoplay callback will surface the unlock banner if browser blocks playback.
        }
      }
    }
  };

  const recoverForeground = (): Promise<void> => {
    if (deps.isCancelled() || !deps.isVisible()) return Promise.resolve();
    if (inFlightRecovery) return inFlightRecovery;

    inFlightRecovery = (async () => {
      const connState = deps.getConnectionState();

      if (needsReconnect || connState === "DISCONNECTED") {
        if (!deps.isOnline()) {
          needsReconnect = true;
          return;
        }
        needsReconnect = false;
        pendingForegroundRecovery = false;
        deps.triggerFullReconnect();
        return;
      }

      if (connState === "RECONNECTING" || connState === "CONNECTING") {
        pendingForegroundRecovery = true;
        return;
      }

      if (connState !== "CONNECTED") return;

      resumeRemoteAudio();
      if (audioContextInterrupted) {
        deps.onAudioInterruptedChange(true);
      }

      // Wait for any in-flight background pause to finish before re-enabling camera.
      if (camPausePromise) {
        await camPausePromise.catch(() => {});
        camPausePromise = null;
        if (deps.isCancelled() || !deps.isVisible()) return;
      }

      const mic = deps.getMicTrack();
      const cam = deps.getCamTrack();
      const micDead = Boolean(mic && (micEnded || mic.getMediaStreamTrack()?.readyState === "ended"));
      const shouldRestoreCam = Boolean(cam && deps.isCamWanted() && camPausedForBackground);
      const camDead = Boolean(
        deps.isCamWanted() &&
          !camPausedForBackground &&
          (camEnded || !cam || cam.getMediaStreamTrack()?.readyState === "ended"),
      );

      if (!micDead && !shouldRestoreCam && !camDead) return;

      deps.onStatusChange("reconnecting");
      try {
        if (micDead) {
          micEnded = false;
          await deps.recreateMicTrack();
          if (deps.isCancelled()) return;
        }

        if (shouldRestoreCam && cam) {
          camPausedForBackground = false;
          camEnded = false;
          try {
            await cam.setEnabled(true);
            if (!deps.isCancelled() && deps.isCamWanted()) {
              deps.onCameraPausedForBackground(false);
            }
          } catch {
            if (!deps.isCancelled() && deps.isCamWanted()) {
              await deps.recreateCamTrack();
            }
          }
        } else if (camDead) {
          camEnded = false;
          await deps.recreateCamTrack();
        }

        if (!deps.isCancelled()) {
          deps.onStatusChange("connected");
        }
      } catch (e) {
        if (!deps.isCancelled()) {
          deps.onRecoveryError(e);
        }
      }
    })().finally(() => {
      inFlightRecovery = null;
    });

    return inFlightRecovery;
  };

  return {
    onHidden() {
      if (deps.isCancelled() || !deps.isMobile()) return;
      if (deps.getConnectionState() !== "CONNECTED") return;
      if (!deps.isCamWanted()) return;
      const cam = deps.getCamTrack();
      if (!cam || camPausedForBackground) return;

      camPausedForBackground = true;
      deps.onCameraPausedForBackground(true);
      camPausePromise = cam.setEnabled(false).catch(() => {});
    },

    recoverForeground,

    onOnline() {
      if (deps.isCancelled() || !deps.isVisible()) return;
      if (needsReconnect || deps.getConnectionState() === "DISCONNECTED") {
        void recoverForeground();
      }
    },

    onConnectionStateChange(curState: string, reason?: string) {
      if (deps.isCancelled()) return;
      if (curState === "RECONNECTING") {
        deps.onStatusChange("reconnecting");
      } else if (curState === "CONNECTED") {
        needsReconnect = false;
        deps.onStatusChange("connected");
        if (pendingForegroundRecovery && deps.isVisible()) {
          pendingForegroundRecovery = false;
          void recoverForeground();
        }
      } else if (curState === "DISCONNECTED" && reason !== "LEAVE") {
        needsReconnect = true;
        if (deps.isVisible() && deps.isOnline()) {
          needsReconnect = false;
          deps.triggerFullReconnect();
        }
      }
    },

    onAudioContextStateChanged(currState: string) {
      if (deps.isCancelled()) return;
      if (currState === "running") {
        audioContextInterrupted = false;
        deps.onAudioInterruptedChange(false);
      } else if (currState === "interrupted" || currState === "suspended") {
        audioContextInterrupted = true;
        if (deps.isVisible()) {
          deps.onAudioInterruptedChange(true);
        }
      }
    },

    onTrackEnded(kind: "audio" | "video") {
      if (deps.isCancelled()) return;
      if (kind === "audio") {
        micEnded = true;
      } else {
        if (camPausedForBackground || !deps.isCamWanted()) return;
        camEnded = true;
      }
      if (deps.isVisible()) {
        void recoverForeground();
      }
    },

    onUserToggledCamera(nextCamOn: boolean) {
      if (!nextCamOn) {
        camPausedForBackground = false;
        camEnded = false;
      }
    },

    isCameraPausedForBackground() {
      return camPausedForBackground;
    },
  };
}
