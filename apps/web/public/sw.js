/* eslint-disable no-restricted-globals */

const CACHE_NAME = "r-pwa-v1";

const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/favicon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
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

function shouldBypassRequest(url) {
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

  return false;
}

function isStaticAssetRequest(request, url) {
  if (url.origin !== self.location.origin) {
    return false;
  }

  const { pathname } = url;
  if (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/splash/")
  ) {
    return true;
  }

  if (request.destination === "font" || request.destination === "image") {
    return true;
  }

  return STATIC_EXT_RE.test(pathname);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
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
            .filter((key) => key !== CACHE_NAME)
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

  if (shouldBypassRequest(url)) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        if (cached) {
          return cached;
        }
        const offline = await caches.match("/offline.html");
        return offline || Response.error();
      })
    );
    return;
  }

  if (isStaticAssetRequest(request, url)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);

        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === "basic") {
              cache.put(request, response.clone()).catch(() => {});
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

  event.waitUntil(self.registration.showNotification(title, options));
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
