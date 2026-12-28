/* eslint-disable no-restricted-globals */

const PRECACHE_NAME = "r-precache-v2";
const STATIC_CACHE_NAME = "r-static-v2";
const ASSET_CACHE_NAME = "r-assets-v2";

const ALLOWED_CACHES = [PRECACHE_NAME, STATIC_CACHE_NAME, ASSET_CACHE_NAME];
const STATIC_CACHE_MAX_ENTRIES = 120;
const ASSET_CACHE_MAX_ENTRIES = 60;
const NAVIGATE_TIMEOUT_MS = 8000;

const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/favicon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/badge-96.png",
];

const BYPASS_HOST_SUFFIXES = [
  ".convex.cloud",
  ".convex.site",
  ".agora.io",
  ".agoraio.cn",
  ".sd-rtn.com",
];

const STATIC_EXT_RE = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf)$/i;

function shouldBypassRequest(request, url) {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return true;
  }

  const host = url.hostname.toLowerCase();
  for (const suffix of BYPASS_HOST_SUFFIXES) {
    if (host === suffix.slice(1) || host.endsWith(suffix)) {
      return true;
    }
  }

  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) {
    return true;
  }

  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    return true;
  }

  return false;
}

function isNextStaticRequest(url) {
  return url.origin === self.location.origin && url.pathname.startsWith("/_next/static/");
}

function isAssetRequest(request, url) {
  if (url.origin !== self.location.origin) {
    return false;
  }

  const { pathname } = url;
  if (
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/splash/") ||
    pathname.startsWith("/screenshots/")
  ) {
    return true;
  }

  if (request.destination === "font" || request.destination === "image") {
    return true;
  }

  return STATIC_EXT_RE.test(pathname);
}

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) {
      return;
    }
    const excess = keys.length - maxEntries;
    await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
  } catch {
    // Ignore cache trimming errors.
  }
}

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let timedRequest;
    try {
      timedRequest = new Request(request, { signal: controller.signal });
    } catch {
      timedRequest = new Request(request.url, {
        credentials: "same-origin",
        redirect: "manual",
        signal: controller.signal,
      });
    }
    return await fetch(timedRequest);
  } finally {
    clearTimeout(timer);
  }
}

function arrayBufferToBase64Url(buffer) {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PRECACHE_NAME).then(async (cache) => {
      await cache.add("/offline.html");
      const rest = PRECACHE_URLS.filter((url) => url !== "/offline.html");
      await Promise.allSettled(rest.map((url) => cache.add(url)));
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ALLOWED_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypassRequest(request, url)) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetchWithTimeout(request, NAVIGATE_TIMEOUT_MS).catch(async () => {
        const precache = await caches.open(PRECACHE_NAME);
        const offline =
          (await precache.match("/offline.html")) ||
          (await caches.match("/offline.html"));
        return offline || Response.error();
      })
    );
    return;
  }

  if (isNextStaticRequest(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) {
          return cached;
        }

        try {
          const response = await fetch(request);
          if (response && response.ok && response.type === "basic") {
            event.waitUntil(
              cache
                .put(request, response.clone())
                .then(() => trimCache(STATIC_CACHE_NAME, STATIC_CACHE_MAX_ENTRIES))
                .catch(() => {})
            );
          }
          return response;
        } catch {
          return Response.error();
        }
      })
    );
    return;
  }

  if (isAssetRequest(request, url)) {
    event.respondWith(
      caches.open(ASSET_CACHE_NAME).then(async (cache) => {
        const cached = (await cache.match(request)) || (await caches.match(request));

        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === "basic") {
              event.waitUntil(
                cache
                  .put(request, response.clone())
                  .then(() => trimCache(ASSET_CACHE_NAME, ASSET_CACHE_MAX_ENTRIES))
                  .catch(() => {})
              );
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const networkResponse = await networkPromise;
        return networkResponse || Response.error();
      })
    );
  }
});

function resolveNotificationUrl(data) {
  if (!data || typeof data !== "object") {
    return "/home";
  }

  switch (data.type) {
    case "test":
      return "/you";
    case "friendRequest":
      return "/alerts";
    case "friendAccepted":
    case "friendOnline":
      return data.userId ? `/friend/${encodeURIComponent(String(data.userId))}` : "/friends";
    case "roomInvite":
    case "roomOpened":
    case "mention":
    case "nowHost":
      return data.roomId ? `/room/${encodeURIComponent(String(data.roomId))}` : "/home";
    default:
      return "/home";
  }
}

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title =
    typeof payload.title === "string" && payload.title.trim().length > 0
      ? payload.title
      : "R";
  const body = typeof payload.body === "string" ? payload.body : "";
  const data =
    payload.data && typeof payload.data === "object" ? payload.data : {};

  const tag = data.roomId
    ? `room-${data.roomId}`
    : typeof data.type === "string"
      ? data.type
      : undefined;

  const options = {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    data,
  };

  if (tag) {
    options.tag = tag;
    // Alert again for replacements and let the device choose its normal sound.
    options.renotify = true;
  }

  const updateBadge = async () => {
    try {
      if (self.navigator && typeof self.navigator.setAppBadge === "function") {
        await self.navigator.setAppBadge();
      }
    } catch {
      // Ignore badging errors on unsupported platforms.
    }
  };

  event.waitUntil(
    Promise.all([self.registration.showNotification(title, options), updateBadge()])
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        let subscription = event.newSubscription || null;
        if (!subscription) {
          const oldOptions = event.oldSubscription && event.oldSubscription.options;
          const subscribeOptions =
            oldOptions && oldOptions.applicationServerKey
              ? {
                  userVisibleOnly: oldOptions.userVisibleOnly !== false,
                  applicationServerKey: oldOptions.applicationServerKey,
                }
              : { userVisibleOnly: true };
          subscription = await self.registration.pushManager.subscribe(subscribeOptions);
        }

        if (!subscription) return;
        const p256dh = arrayBufferToBase64Url(subscription.getKey("p256dh"));
        const auth = arrayBufferToBase64Url(subscription.getKey("auth"));
        if (!subscription.endpoint || !p256dh || !auth) return;

        const serialized = {
          endpoint: subscription.endpoint,
          p256dh,
          auth,
        };

        const clientList = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        for (const client of clientList) {
          client.postMessage({
            type: "PUSH_SUBSCRIPTION_CHANGED",
            subscription: serialized,
          });
        }
      } catch {
        // Silent best-effort re-subscription; client will also re-sync on next open.
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetPath = resolveNotificationUrl(event.notification.data);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          let clientOrigin = "";
          try {
            clientOrigin = new URL(client.url).origin;
          } catch {
            continue;
          }

          if (clientOrigin === self.location.origin) {
            if ("focus" in client) {
              await client.focus().catch(() => {});
            }

            if (typeof client.navigate === "function") {
              try {
                await client.navigate(targetUrl);
                return;
              } catch {
                // Fall back to postMessage navigation below.
              }
            }

            client.postMessage({ type: "NAVIGATE", url: targetPath });
            return;
          }
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
