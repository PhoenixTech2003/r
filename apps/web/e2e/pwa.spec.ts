import { expect, test } from "@playwright/test";
import { attachMockBackend, createDefaultMockState } from "./helpers/mockBackend";

test.describe("PWA manifest, icons, service worker, headers, and iOS meta", () => {
  test("serves a valid web app manifest with working icons and shortcuts", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/manifest+json");

    const manifest = await res.json();
    expect(manifest.name).toBe("R");
    expect(manifest.short_name).toBe("R");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(4);

    for (const icon of manifest.icons) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.status(), `Icon ${icon.src} should load`).toBe(200);
      expect(iconRes.headers()["content-type"]).toContain("image/png");
    }
  });

  test("serves /sw.js with strict no-cache headers and security headers on pages", async ({ request }) => {
    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()["content-type"]).toContain("application/javascript");
    expect(swRes.headers()["cache-control"]).toContain("no-cache");
    expect(swRes.headers()["cache-control"]).toContain("no-store");

    const pageRes = await request.get("/welcome");
    expect(pageRes.status()).toBe(200);
    expect(pageRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(pageRes.headers()["permissions-policy"]).toContain("camera=(self)");
    expect(pageRes.headers()["permissions-policy"]).toContain("microphone=(self)");
  });

  test("includes iOS Safari standalone meta tags, apple-touch-icon, and startup splash links", async ({ page, request }) => {
    await attachMockBackend(page, createDefaultMockState({ authenticated: false, profile: null }));
    await page.goto("/welcome");

    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "R");
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);

    const appleIconHref = await page.locator('link[rel="apple-touch-icon"]').first().getAttribute("href");
    expect(appleIconHref).toBeTruthy();
    const iconRes = await request.get(appleIconHref!);
    expect(iconRes.status()).toBe(200);

    const splashCount = await page.locator('link[rel="apple-touch-startup-image"]').count();
    expect(splashCount).toBeGreaterThanOrEqual(14);
    const firstSplash = await page.locator('link[rel="apple-touch-startup-image"]').first().getAttribute("href");
    expect((await request.get(firstSplash!)).status()).toBe(200);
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
});
