"use client";

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export type PushSupportState =
  | "unsupported"
  | "needs-ios-install"
  | "unconfigured"
  | "denied"
  | "prompt"
  | "subscribed";

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return iOS || iPadOs;
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    nav.standalone === true
  );
}

export function isIosSafariNeedingInstall(): boolean {
  return isIosDevice() && !isStandalonePwa();
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function getPushSupportState(): Promise<{
  state: PushSupportState;
  subscription: PushSubscription | null;
}> {
  if (typeof window === "undefined") return { state: "unsupported", subscription: null };
  if (isIosSafariNeedingInstall()) return { state: "needs-ios-install", subscription: null };
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return { state: "unsupported", subscription: null };
  }
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
    return { state: "unconfigured", subscription: null };
  }
  if (Notification.permission === "denied") {
    return { state: "denied", subscription: null };
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub && Notification.permission === "granted") {
      return { state: "subscribed", subscription: sub };
    }
    return { state: "prompt", subscription: null };
  } catch {
    return { state: "unsupported", subscription: null };
  }
}

export async function subscribeToWebPush(): Promise<{
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
}> {
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidKey) {
    throw new Error("Push notifications aren't configured for this deployment yet.");
  }
  if (isIosSafariNeedingInstall()) {
    throw new Error("Add R to your Home Screen first, then open it from there to enable notifications.");
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("This browser doesn't support web push notifications.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notifications were blocked. Allow them in your browser or device settings.");
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });
  }

  const p256dh = arrayBufferToBase64Url(subscription.getKey("p256dh"));
  const auth = arrayBufferToBase64Url(subscription.getKey("auth"));
  if (!p256dh || !auth) {
    throw new Error("Couldn't read push encryption keys from this browser.");
  }

  return {
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    userAgent: navigator.userAgent.slice(0, 200),
  };
}

export async function unsubscribeFromWebPush(): Promise<string | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  const reg =
    (await navigator.serviceWorker.getRegistration("/")) ??
    (await navigator.serviceWorker.getRegistration());
  if (!reg || !("pushManager" in reg)) return null;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return endpoint;
}

// --- App Badging API ---

type BadgingNavigator = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function clearAppBadge(): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as BadgingNavigator;
  if (typeof nav.clearAppBadge === "function") {
    void nav.clearAppBadge().catch(() => {});
  }
}

export function setAppBadge(count: number): void {
  if (typeof navigator === "undefined") return;
  if (!Number.isFinite(count) || count <= 0) {
    clearAppBadge();
    return;
  }
  const nav = navigator as BadgingNavigator;
  if (typeof nav.setAppBadge === "function") {
    void nav.setAppBadge(Math.floor(count)).catch(() => {});
  }
}

// --- Service Worker Update Store ---

type SwState = {
  registration: ServiceWorkerRegistration | null;
  updateReady: boolean;
  updateKey: number;
};

const SERVER_SW_SNAPSHOT: SwState = Object.freeze({
  registration: null,
  updateReady: false,
  updateKey: 0,
});

let swState: SwState = {
  registration: null,
  updateReady: false,
  updateKey: 0,
};
const swListeners = new Set<() => void>();
let swInitialized = false;

function emitSw() {
  swListeners.forEach((l) => l());
}

export const swStore = {
  subscribe(listener: () => void) {
    swListeners.add(listener);
    return () => swListeners.delete(listener);
  },
  getSnapshot: () => swState,
  getServerSnapshot: (): SwState => SERVER_SW_SNAPSHOT,
};

export function registerServiceWorker(onNavigate?: (url: string) => void) {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (swInitialized) return;
  swInitialized = true;

  if (
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_ENABLE_DEV_SW !== "1"
  ) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    return;
  }

  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  navigator.serviceWorker.addEventListener("message", (event) => {
    const data = event.data as { type?: string; url?: string } | null;
    if (data?.type === "NAVIGATE" && typeof data.url === "string" && onNavigate) {
      onNavigate(data.url);
    }
  });

  navigator.serviceWorker
    .register("/sw.js", { scope: "/", updateViaCache: "none" })
    .then((reg) => {
      const markWaiting = () => {
        swState = { registration: reg, updateReady: true, updateKey: swState.updateKey + 1 };
        emitSw();
      };

      swState = { ...swState, registration: reg };
      emitSw();

      if (reg.waiting) markWaiting();

      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            markWaiting();
          }
        });
      });

      // Check for updates whenever the user returns to the app.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          reg.update().catch(() => {});
        }
      });
    })
    .catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
}

export async function checkForSwUpdate(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  const reg = swState.registration ?? (await navigator.serviceWorker.getRegistration("/"));
  if (!reg) return false;
  await reg.update();

  const markWaiting = () => {
    swState = { registration: reg, updateReady: true, updateKey: swState.updateKey + 1 };
    emitSw();
  };

  if (reg.waiting) {
    markWaiting();
    return true;
  }

  const installing = reg.installing;
  if (!installing) return false;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      installing.removeEventListener("statechange", onStateChange);
      if (ready) markWaiting();
      resolve(ready);
    };

    const onStateChange = () => {
      if (installing.state === "installed") {
        finish(Boolean(navigator.serviceWorker.controller && reg.waiting));
      } else if (installing.state === "redundant" || installing.state === "activated") {
        finish(false);
      }
    };

    const timer = window.setTimeout(() => {
      finish(Boolean(navigator.serviceWorker.controller && reg.waiting));
    }, 8000);

    installing.addEventListener("statechange", onStateChange);
    onStateChange();
  });
}

export function applySwUpdate() {
  const waiting = swState.registration?.waiting;
  if (waiting) {
    waiting.postMessage({ type: "SKIP_WAITING" });
  } else if (typeof window !== "undefined") {
    window.location.reload();
  }
}

// --- Install Prompt Store (Android / Desktop Chrome / Edge) ---

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();
let installListening = false;

export const installPromptStore = {
  init() {
    if (typeof window === "undefined" || installListening) return;
    installListening = true;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      installListeners.forEach((l) => l());
    });
    window.addEventListener("appinstalled", () => {
      deferredPrompt = null;
      installListeners.forEach((l) => l());
    });
  },
  subscribe(listener: () => void) {
    installListeners.add(listener);
    return () => installListeners.delete(listener);
  },
  getSnapshot: () => deferredPrompt,
  getServerSnapshot: () => null,
  async prompt(): Promise<"accepted" | "dismissed" | "unavailable"> {
    if (!deferredPrompt) return "unavailable";
    const ev = deferredPrompt;
    deferredPrompt = null;
    installListeners.forEach((l) => l());
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    return outcome;
  },
};

// --- Share / Clipboard fallback ---

export async function shareOrCopy(payload: { title?: string; text: string; url?: string }): Promise<"shared" | "copied"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share(payload);
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return "shared";
    }
  }
  const combined = payload.url ? `${payload.text} ${payload.url}` : payload.text;
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(combined);
    return "copied";
  }
  throw new Error("Sharing isn't supported in this browser.");
}
