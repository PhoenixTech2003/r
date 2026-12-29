import { expect, test } from "@playwright/test";
import { attachMockBackend, createDefaultMockState } from "./helpers/mockBackend";

// Keep Playwright's network interception active on WebKit (SW registration is tested in pwa.spec.ts).
test.use({ serviceWorkers: "block" });

test.describe("Core app flows: Home, Friends, Alerts, New Game, and Settings", () => {
  test("home, friends search, add friend, and accepting incoming friend request", async ({ page }) => {
    const state = createDefaultMockState();
    await attachMockBackend(page, state);

    await page.goto("/home");
    await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
    await expect(page.getByText("Start a game", { exact: true })).toBeVisible();
    await expect(page.getByText("Friends online", { exact: true })).toBeVisible();
    await expect(page.getByText("Recent games", { exact: true })).toBeVisible();

    // Navigate to Friends via primary navigation
    await page.getByRole("link", { name: "Friends" }).click();
    await expect(page).toHaveURL(/\/friends$/);
    await expect(page.getByText("Sam", { exact: true })).toBeVisible();
    await expect(page.getByText("Jordan", { exact: true })).toBeVisible();

    // Accept incoming friend request
    await page.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByText("@jordan, online")).toBeVisible();

    // Open Add Friend and search by username
    await page.getByRole("button", { name: "Add a friend" }).click();
    await expect(page).toHaveURL(/\/add-friend$/);
    await page.getByLabel("Search by username").fill("riley");
    await expect(page.getByText("Riley", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByText("Requested", { exact: true })).toBeVisible();
  });

  test("creates a new game from category picker through game settings and invite friends", async ({ page }) => {
    const state = createDefaultMockState();
    await attachMockBackend(page, state);

    await page.goto("/new-game");
    await page.getByRole("link", { name: /Relationship cards/ }).click();
    await page.getByRole("button", { name: /Fun & Random/i }).click();
    await page.getByRole("button", { name: "Next" }).click();

    await expect(page).toHaveURL(/\/game-settings/);
    await expect(page.getByText("Number of questions")).toBeVisible();
    await page.getByRole("button", { name: "More questions" }).click();
    await expect(page.getByText("11", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Choose who to invite" }).click();
    await expect(page).toHaveURL(/\/invite-friends/);

    await page.getByRole("checkbox", { name: /Sam/i }).click();
    await page.getByRole("button", { name: /Invite 1 and open the room/i }).click();

    await expect(page).toHaveURL(/\/room\/room_live_1$/);
    await expect(page.getByText("Waiting for everyone")).toBeVisible();
  });

  test("settings theme switcher persists across reloads, 18+ confirmation dialog, and history/blocked pages", async ({ page }) => {
    const state = createDefaultMockState();
    await attachMockBackend(page, state);

    await page.goto("/you");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

    // Switch to Dark theme and verify root data-theme + persistence
    await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // 18+ mode confirmation dialog
    await page.getByRole("switch", { name: /Allow 18\+ questions/i }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByRole("switch", { name: /Allow 18\+ questions/i })).toHaveAttribute("aria-checked", "true");

    // History screen
    await page.getByRole("link", { name: /Game history/i }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(page.getByText("Every conversation so far")).toBeVisible();
    await expect(page.getByText("Fun & Random")).toBeVisible();

    // Blocked screen
    await page.goto("/blocked");
    await expect(page.getByText("No one is blocked")).toBeVisible();
  });

  test("iOS Safari shows guided Add to Home Screen install sheet on Home", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "webkit-ios", "iOS Safari install guide applies to iOS browsers");
    const state = createDefaultMockState();
    await attachMockBackend(page, state);

    await page.goto("/home");
    await expect(page.getByText("Install R as an app")).toBeVisible();
    await page.getByRole("button", { name: "How" }).click();
    await expect(page.getByText("Install R on iPhone & iPad")).toBeVisible();
    await expect(page.getByText("Tap the Share button in Safari")).toBeVisible();
    await page.getByRole("button", { name: "Got it" }).click();
    await expect(page.getByText("Install R on iPhone & iPad")).toBeHidden();
  });
});

test("New game opens a library with separate setups on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await attachMockBackend(page, createDefaultMockState());
  await page.goto("/home");
  await page.getByRole("button", { name: "New game" }).click();
  const cards = page.getByRole("link", { name: /Relationship cards/ });
  const puzzle = page.getByRole("link", { name: /Jigsaw puzzle/ });
  await expect(cards).toBeVisible();
  await expect(puzzle).toBeVisible();
  await cards.click();
  await page.getByRole("button", { name: "Custom mix" }).click();
  await expect(page).toHaveURL(/\/custom-mix/);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await puzzle.click();
  await expect(page.getByRole("button", { name: "Choose a photo" })).toBeVisible();
  await expect(page.getByText("Custom mix")).toHaveCount(0);
});
