import { expect, test } from "@playwright/test";
import { attachMockBackend, createDefaultMockState, createMockRoom } from "./helpers/mockBackend";

test.describe("PWA manifest, icons, service worker, headers, and iOS meta", () => {
  test("serves a valid web app manifest with working icons, shortcuts, and screenshots", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/manifest+json");

    const manifest = await res.json();
    expect(manifest.name).toBe("R");
    expect(manifest.short_name).toBe("R");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.lang).toBe("en");
    expect(manifest.dir).toBe("ltr");
    expect(manifest.prefer_related_applications).toBe(false);
    expect(manifest.launch_handler?.client_mode).toContain("focus-existing");

    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(4);
    for (const icon of manifest.icons) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.status(), `Icon ${icon.src} should load`).toBe(200);
      expect(iconRes.headers()["content-type"]).toContain("image/png");
    }

    expect(Array.isArray(manifest.shortcuts)).toBe(true);
    expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(1);

    expect(Array.isArray(manifest.screenshots)).toBe(true);
    expect(manifest.screenshots.length).toBeGreaterThanOrEqual(2);
    const formFactors = manifest.screenshots.map((s: { form_factor?: string }) => s.form_factor);
    expect(formFactors).toContain("narrow");
    expect(formFactors).toContain("wide");
    for (const screenshot of manifest.screenshots) {
      const shotRes = await request.get(screenshot.src);
      expect(shotRes.status(), `Screenshot ${screenshot.src} should load`).toBe(200);
      expect(shotRes.headers()["content-type"]).toContain("image/png");
    }
  });

  test("serves /sw.js with strict no-cache headers, security headers on pages, and static asset caching", async ({
    request,
  }) => {
    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()["content-type"]).toContain("application/javascript");
    expect(swRes.headers()["cache-control"]).toContain("no-cache");
    expect(swRes.headers()["cache-control"]).toContain("no-store");

    const pageRes = await request.get("/welcome");
    expect(pageRes.status()).toBe(200);
    expect(pageRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(pageRes.headers()["x-frame-options"]).toBe("DENY");
    expect(pageRes.headers()["content-security-policy"]).toBeTruthy();
    expect(pageRes.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(pageRes.headers()["permissions-policy"]).toContain("camera=(self)");
    expect(pageRes.headers()["permissions-policy"]).toContain("microphone=(self)");

    const iconRes = await request.get("/icons/icon-192.png");
    expect(iconRes.status()).toBe(200);
    expect(iconRes.headers()["cache-control"]).toContain("max-age=");
  });

  test("includes iOS Safari standalone meta tags, zoomable viewport, apple-touch-icon, and 22 startup splash links", async ({
    page,
    request,
  }) => {
    await attachMockBackend(page, createDefaultMockState({ authenticated: false, profile: null }));
    await page.goto("/welcome");

    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "R");

    const viewportContent = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(viewportContent).toMatch(/viewport-fit=cover/);
    expect(viewportContent).not.toMatch(/maximum-scale\s*=\s*1(\.0)?(,|$|\s)/i);
    expect(viewportContent).not.toMatch(/user-scalable\s*=\s*(no|0)/i);

    const appleIconHref = await page.locator('link[rel="apple-touch-icon"]').first().getAttribute("href");
    expect(appleIconHref).toBeTruthy();
    const iconRes = await request.get(appleIconHref!);
    expect(iconRes.status()).toBe(200);

    const splashLinks = page.locator('link[rel="apple-touch-startup-image"]');
    const splashCount = await splashLinks.count();
    expect(splashCount).toBeGreaterThanOrEqual(22);
    for (const index of [0, Math.floor(splashCount / 2), splashCount - 1]) {
      const splashHref = await splashLinks.nth(index).getAttribute("href");
      expect(splashHref).toBeTruthy();
      const splashRes = await request.get(splashHref!);
      expect(splashRes.status(), `Splash ${splashHref} should load`).toBe(200);
      expect(splashRes.headers()["content-type"]).toContain("image/png");
    }
  });

  test("boots /welcome and /sign-in with zero console errors and named auth inputs", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await attachMockBackend(page, createDefaultMockState({ authenticated: false, profile: null }));

    await page.goto("/welcome", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Questions that bring you closer/i })).toBeVisible();

    await page.goto("/sign-in", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();
    await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("name", /\S+/);
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("name", /\S+/);

    expect(consoleErrors, `Unexpected console.error messages: ${consoleErrors.join("\n")}`).toEqual([]);
    expect(pageErrors, `Unexpected pageerror messages: ${pageErrors.join("\n")}`).toEqual([]);
  });

  test("registers the service worker and displays the offline banner when disconnected", async ({ page, context }) => {
    await attachMockBackend(page, createDefaultMockState({ authenticated: false, profile: null }));
    await page.goto("/welcome", { waitUntil: "networkidle" });

    // Wait for service worker registration
    const swRegistered = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swRegistered).toBe(true);

    // Go offline and verify live offline banner appears
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await expect(page.getByText(/You’re offline/i)).toBeVisible();

    // Come back online and verify banner disappears
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(page.getByText(/You’re offline/i)).toBeHidden();
  });

  test("sends a test notification to the active browser subscription", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "iOS requires an installed app for Web Push");
    const state = createDefaultMockState();
    await attachMockBackend(page, state);
    const endpoint = "https://fcm.googleapis.com/fcm/send/test-device";
    await page.addInitScript((endpoint) => {
      Object.defineProperty(Notification, "permission", { get: () => "granted" });
      Notification.requestPermission = async () => "granted";
      Object.defineProperty(PushManager.prototype, "getSubscription", {
        value: async () => ({ endpoint, getKey: () => new ArrayBuffer(16) }),
      });
    }, endpoint);
    await page.goto("/you", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Send test notification" }).click();
    await expect(page.getByText(/Test sent/)).toBeVisible();
    expect(state.testPushEndpoint).toBe(endpoint);
  });

  test("precaches /offline.html in the versioned r-precache-v2 cache", async ({ page }) => {
    await attachMockBackend(page, createDefaultMockState({ authenticated: false, profile: null }));
    await page.goto("/welcome", { waitUntil: "networkidle" });

    const precacheState = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator) || !("caches" in window)) {
        return { hasPrecache: false, hasOffline: false };
      }
      await navigator.serviceWorker.ready;
      const names = await caches.keys();
      const hasPrecache = names.includes("r-precache-v2");
      if (!hasPrecache) return { hasPrecache, hasOffline: false };
      const cache = await caches.open("r-precache-v2");
      const offlineMatch = await cache.match("/offline.html");
      return { hasPrecache, hasOffline: Boolean(offlineMatch) };
    });

    expect(precacheState).toEqual({ hasPrecache: true, hasOffline: true });
  });

  test("offline fallback page (/offline.html) renders cleanly without external dependencies", async ({ page }) => {
    await page.goto("/offline.html");
    await expect(page.getByRole("button", { name: /Try again/i })).toBeVisible();
  });

  test("has no horizontal overflow on mobile or desktop viewports", async ({ page }) => {
    await attachMockBackend(page, createDefaultMockState({ authenticated: false, profile: null }));
    await page.goto("/welcome");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
  });

  test.describe("dynamic theme-color and color-scheme sync", () => {
    test.use({ serviceWorkers: "block" });

    test("keeps a single authoritative theme-color and color-scheme across Light, Dark, and dark rooms", async ({
      page,
    }) => {
      await attachMockBackend(page, createDefaultMockState({ room: createMockRoom("live") }));
      await page.goto("/you");
      await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

      const getThemeColors = () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')).map((el) =>
            el.content.toUpperCase(),
          ),
        );

      // Switch to Dark theme
      await page.getByRole("button", { name: "Dark", exact: true }).click();
      await expect.poll(async () => {
        const colors = await getThemeColors();
        return colors.length > 0 && colors.every((c) => c === "#1E0D16");
      }).toBe(true);
      await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe("dark");

      // Switch to Light theme
      await page.getByRole("button", { name: "Light", exact: true }).click();
      await expect.poll(async () => {
        const colors = await getThemeColors();
        return colors.length > 0 && colors.every((c) => c === "#FBEDEC");
      }).toBe(true);
      await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe("light");

      // Enter a live room (always dark even when app appearance is Light)
      await page.goto("/room/room_live_1");
      await expect(page.getByText("What small ritual makes your week feel brighter?")).toBeVisible();
      await expect.poll(async () => {
        const colors = await getThemeColors();
        return colors.length > 0 && colors.every((c) => c === "#1E0D16");
      }).toBe(true);
      await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe("dark");
    });
  });
});
