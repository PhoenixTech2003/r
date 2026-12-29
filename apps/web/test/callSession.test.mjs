import assert from "node:assert/strict";
import test from "node:test";
import {
  clearCallMediaSession,
  createCallLifecycleController,
  isMobileDevice,
  syncCallMediaSession,
} from "../src/lib/callSession.ts";

class FakeMediaMetadata {
  constructor(init) {
    this.title = init.title;
    this.artist = init.artist;
    this.artwork = init.artwork;
  }
}

function createFakeMediaSession({ rejectConferencingActions = false } = {}) {
  const handlers = new Map();
  const micHistory = [];
  const camHistory = [];
  return {
    metadata: null,
    playbackState: "none",
    handlers,
    micHistory,
    camHistory,
    setActionHandler(action, handler) {
      if (rejectConferencingActions && (action === "togglemicrophone" || action === "togglecamera" || action === "hangup")) {
        throw new TypeError(`Unsupported action: ${action}`);
      }
      handlers.set(action, handler);
    },
    setMicrophoneActive(active) {
      micHistory.push(active);
      return Promise.resolve();
    },
    setCameraActive(active) {
      camHistory.push(active);
      return Promise.resolve();
    },
  };
}

function createHarness(overrides = {}) {
  const state = {
    mobile: true,
    cancelled: false,
    visible: true,
    online: true,
    connectionState: "CONNECTED",
    micWanted: true,
    camWanted: true,
    micReadyState: "live",
    camReadyState: "live",
    camEnabledCalls: [],
    failCamReenable: false,
    remoteAudioTracks: [],
    resumeAudioContextCount: 0,
    statuses: [],
    audioBlockedHistory: [],
    cameraPausedHistory: [],
    micRecreated: 0,
    camRecreated: 0,
    fullReconnects: 0,
    recoveryErrors: [],
    ...overrides,
  };

  let camSetEnabledResolver = null;

  const micTrack = {
    getMediaStreamTrack: () => ({ readyState: state.micReadyState }),
  };

  const camTrack = {
    getMediaStreamTrack: () => ({ readyState: state.camReadyState }),
    setEnabled(enabled) {
      state.camEnabledCalls.push(enabled);
      if (enabled && state.failCamReenable) {
        return Promise.reject(new Error("Camera stream invalid"));
      }
      if (!enabled && state.deferCamDisable) {
        return new Promise((resolve) => {
          camSetEnabledResolver = resolve;
        });
      }
      return Promise.resolve();
    },
  };

  const controller = createCallLifecycleController({
    isMobile: () => state.mobile,
    isCancelled: () => state.cancelled,
    isVisible: () => state.visible,
    isOnline: () => state.online,
    getConnectionState: () => state.connectionState,
    isMicWanted: () => state.micWanted,
    isCamWanted: () => state.camWanted,
    getMicTrack: () => (state.noMicTrack ? null : micTrack),
    getCamTrack: () => (state.noCamTrack ? null : camTrack),
    getRemoteAudioTracks: () => state.remoteAudioTracks,
    resumeAudioContext: () => {
      state.resumeAudioContextCount += 1;
    },
    onStatusChange: (s) => state.statuses.push(s),
    onAudioInterruptedChange: (b) => state.audioBlockedHistory.push(b),
    onCameraPausedForBackground: (p) => state.cameraPausedHistory.push(p),
    recreateMicTrack: async () => {
      state.micRecreated += 1;
      state.micReadyState = "live";
    },
    recreateCamTrack: async () => {
      state.camRecreated += 1;
      state.camReadyState = "live";
    },
    triggerFullReconnect: () => {
      state.fullReconnects += 1;
    },
    onRecoveryError: (e) => state.recoveryErrors.push(e),
  });

  return {
    state,
    controller,
    resolveDeferredDisable() {
      camSetEnabledResolver?.();
      camSetEnabledResolver = null;
    },
  };
}

test("syncCallMediaSession sets metadata, active states, and conferencing handlers, and clears cleanly", () => {
  const prevMediaMetadata = globalThis.MediaMetadata;
  globalThis.MediaMetadata = FakeMediaMetadata;
  try {
    const session = createFakeMediaSession();
    let micToggles = 0;
    let camToggles = 0;

    syncCallMediaSession({
      active: true,
      title: "Date night",
      micOn: true,
      camOn: false,
      handlers: {
        toggleMic: () => {
          micToggles += 1;
        },
        toggleCam: () => {
          camToggles += 1;
        },
      },
      session,
    });

    assert.equal(session.playbackState, "playing");
    assert.equal(session.metadata?.title, "Date night");
    assert.equal(session.metadata?.artist, "R");
    assert.equal(session.metadata?.artwork.length, 2);
    assert.deepEqual(session.micHistory, [true]);
    assert.deepEqual(session.camHistory, [false]);

    session.handlers.get("togglemicrophone")?.();
    session.handlers.get("togglecamera")?.();
    assert.equal(micToggles, 1);
    assert.equal(camToggles, 1);
    assert.equal(session.handlers.get("hangup"), null);

    clearCallMediaSession(session);
    assert.equal(session.playbackState, "none");
    assert.equal(session.metadata, null);
    assert.equal(session.handlers.get("togglemicrophone"), null);
    assert.equal(session.handlers.get("togglecamera"), null);
    assert.deepEqual(session.micHistory, [true, false]);
    assert.deepEqual(session.camHistory, [false, false]);
  } finally {
    globalThis.MediaMetadata = prevMediaMetadata;
  }
});

test("syncCallMediaSession tolerates browsers that throw on conferencing action names", () => {
  const session = createFakeMediaSession({ rejectConferencingActions: true });
  assert.doesNotThrow(() => {
    syncCallMediaSession({
      active: true,
      title: "Fun & Random",
      micOn: true,
      camOn: true,
      handlers: { toggleMic: () => {}, toggleCam: () => {} },
      session,
    });
    clearCallMediaSession(session);
  });
});

test("isMobileDevice detects coarse pointer, fine pointer, and user-agent fallbacks", () => {
  assert.equal(isMobileDevice({ matchMedia: (q) => ({ matches: q === "(pointer: coarse)" }) }, "Desktop"), true);
  assert.equal(isMobileDevice({ matchMedia: (q) => ({ matches: q === "(pointer: fine)" }) }, "iPhone"), false);
  assert.equal(isMobileDevice(undefined, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), true);
  assert.equal(isMobileDevice(undefined, "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"), false);
});

test("mobile backgrounding pauses camera and foreground return restores it cleanly", async () => {
  const { state, controller, resolveDeferredDisable } = createHarness({ mobile: true, deferCamDisable: true });

  state.visible = false;
  controller.onHidden();
  assert.equal(controller.isCameraPausedForBackground(), true);
  assert.deepEqual(state.cameraPausedHistory, [true]);
  assert.deepEqual(state.camEnabledCalls, [false]);

  // Returning while disable is still in flight waits for disable before re-enabling.
  state.visible = true;
  const recovery = controller.recoverForeground();
  assert.deepEqual(state.camEnabledCalls, [false]);
  resolveDeferredDisable();
  await recovery;

  assert.equal(controller.isCameraPausedForBackground(), false);
  assert.deepEqual(state.camEnabledCalls, [false, true]);
  assert.deepEqual(state.cameraPausedHistory, [true, false]);
  assert.deepEqual(state.statuses, ["reconnecting", "connected"]);
  assert.equal(state.camRecreated, 0);
});

test("desktop backgrounding leaves camera active", () => {
  const { state, controller } = createHarness({ mobile: false });
  state.visible = false;
  controller.onHidden();
  assert.equal(controller.isCameraPausedForBackground(), false);
  assert.deepEqual(state.camEnabledCalls, []);
  assert.deepEqual(state.cameraPausedHistory, []);
});

test("camera re-enable failure on return falls back to recreating the camera track", async () => {
  const { state, controller } = createHarness({ mobile: true, failCamReenable: true });

  state.visible = false;
  controller.onHidden();
  state.visible = true;
  await controller.recoverForeground();

  assert.deepEqual(state.camEnabledCalls, [false, true]);
  assert.equal(state.camRecreated, 1);
  assert.deepEqual(state.statuses, ["reconnecting", "connected"]);
});

test("iOS dead mic and camera tracks are re-acquired on foreground return", async () => {
  const { state, controller } = createHarness({ mobile: true });

  state.visible = false;
  state.micReadyState = "ended";
  state.camReadyState = "ended";
  controller.onTrackEnded("audio");
  controller.onTrackEnded("video");
  // While hidden, recovery waits until foreground return.
  assert.equal(state.micRecreated, 0);
  assert.equal(state.camRecreated, 0);

  state.visible = true;
  await controller.recoverForeground();
  assert.equal(state.micRecreated, 1);
  assert.equal(state.camRecreated, 1);
  assert.deepEqual(state.statuses, ["reconnecting", "connected"]);
});

test("background disconnect waits for foreground and online before full reconnect, while LEAVE does not", async () => {
  const { state, controller } = createHarness();

  // Intentional leave never reconnects.
  controller.onConnectionStateChange("DISCONNECTED", "LEAVE");
  assert.equal(state.fullReconnects, 0);

  // Unexpected drop while hidden waits for visibility + online.
  state.visible = false;
  state.online = false;
  state.connectionState = "DISCONNECTED";
  controller.onConnectionStateChange("DISCONNECTED", "NETWORK_ERROR");
  assert.equal(state.fullReconnects, 0);

  // Returning while still offline defers reconnect until network returns.
  state.visible = true;
  await controller.recoverForeground();
  assert.equal(state.fullReconnects, 0);

  // Coming back online triggers full reconnect.
  state.online = true;
  controller.onOnline();
  assert.equal(state.fullReconnects, 1);
});

test("returning while RECONNECTING defers audio & track recovery until CONNECTED", async () => {
  let remotePlays = 0;
  const { state, controller } = createHarness({
    remoteAudioTracks: [{ isPlaying: false, play: () => { remotePlays += 1; } }],
  });

  state.visible = false;
  state.connectionState = "RECONNECTING";
  state.micReadyState = "ended";

  state.visible = true;
  await controller.recoverForeground();
  assert.equal(state.micRecreated, 0);
  assert.equal(remotePlays, 0);

  state.connectionState = "CONNECTED";
  controller.onConnectionStateChange("CONNECTED");
  // Wait for async deferred recovery microtasks.
  await new Promise((r) => setTimeout(r, 0));

  assert.equal(remotePlays, 1);
  assert.equal(state.micRecreated, 1);
});

test("AudioContext interruption prompts unlock, resumes on foreground return, and clears when running", async () => {
  let remotePlays = 0;
  const { state, controller } = createHarness({
    remoteAudioTracks: [{ isPlaying: true, play: () => { remotePlays += 1; } }],
  });

  state.visible = false;
  controller.onAudioContextStateChanged("interrupted");
  assert.deepEqual(state.audioBlockedHistory, []);

  state.visible = true;
  await controller.recoverForeground();
  assert.equal(state.resumeAudioContextCount, 1);
  assert.equal(remotePlays, 1);
  assert.deepEqual(state.audioBlockedHistory, [true]);

  controller.onAudioContextStateChanged("running");
  assert.deepEqual(state.audioBlockedHistory, [true, false]);
});

test("concurrent visibilitychange and pageshow recovery calls are deduplicated", async () => {
  const { state, controller } = createHarness();
  state.micReadyState = "ended";

  await Promise.all([controller.recoverForeground(), controller.recoverForeground()]);
  assert.equal(state.micRecreated, 1);
});
