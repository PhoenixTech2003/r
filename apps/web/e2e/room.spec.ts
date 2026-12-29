import { expect, test } from "@playwright/test";
import { attachMockBackend, createDefaultMockState, createMockRoom } from "./helpers/mockBackend";

// Keep Playwright's network interception active on WebKit (SW registration is tested in pwa.spec.ts).
test.use({ serviceWorkers: "block" });

test.describe("Live room: lobby, deck navigation, keyboard shortcuts, chat mentions, and game over", () => {
  test("full room lifecycle from lobby -> live deck & chat -> game over recap", async ({ page }) => {
    const state = createDefaultMockState({ room: createMockRoom("lobby") });
    await attachMockBackend(page, state);

    await page.goto("/room/room_live_1");

    // Room always uses dark theme
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByText("Waiting for everyone")).toBeVisible();
    await expect(page.getByText("Invited Maya")).toBeVisible();

    // Start the game
    await page.getByRole("button", { name: "Start game" }).click();
    await expect(page.getByText("What small ritual makes your week feel brighter?")).toBeVisible();
    await expect(page.getByText("1 of 3")).toBeVisible();

    // Advance card with keyboard ArrowRight shortcut (web enhancement!)
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("Which shared memory still makes you laugh out loud?")).toBeVisible();
    await expect(page.getByText("2 of 3")).toBeVisible();

    // Go back with ArrowLeft shortcut
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByText("1 of 3")).toBeVisible();

    // Open Deck Overview and jump to question 2
    await page.getByRole("button", { name: "Deck overview" }).click();
    await expect(page.getByText(/Call still on, 2 people/i)).toBeVisible();
    await page.getByRole("button", { name: /Which shared memory/i }).click();
    await expect(page.getByText("2 of 3")).toBeVisible();

    // Open Chat, use @mention picker, send a message, and delete via web delete button
    await page.getByRole("button", { name: /Open chat/i }).click();
    const input = page.getByLabel("Message");
    await input.fill("Hey @s");
    await page.getByRole("button", { name: "Tag Sam" }).click();
    await input.fill("Hey @Sam love this question!");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Hey @Sam love this question!")).toBeVisible();

    // Delete own message with web delete button (no long-press required)
    await page.getByRole("button", { name: /Delete message/i }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("Hey @Sam love this question!")).toBeHidden();

    // Close chat
    await page.getByRole("dialog", { name: "Room chat" }).getByRole("button", { name: "Close chat" }).click();

    // Leave & end game for everyone -> Game Over recap
    await page.getByRole("button", { name: "Leave game" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "End for everyone" }).click();

    await expect(page.getByText("Game over")).toBeVisible();
    await expect(page.getByText("2/3")).toBeVisible();
    await expect(page.getByRole("button", { name: "Play again with the same people" })).toBeVisible();
  });

  test("handles call retry and background/foreground visibility transitions cleanly", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    const state = createDefaultMockState({ room: createMockRoom("live") });
    await attachMockBackend(page, state);

    await page.goto("/room/room_live_1");
    await expect(page.getByText("What small ritual makes your week feel brighter?")).toBeVisible();

    // Headless mock returns an error from agora:token; verify recovery banner & Try again action.
    const callAlert = page.getByRole("alert").filter({ hasText: /Couldn’t connect to the call/i });
    await expect(callAlert).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(callAlert).toBeVisible();

    // Simulate leaving the PWA and returning (visibilitychange + pageshow + online).
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("pageshow"));
      window.dispatchEvent(new Event("online"));
    });

    // Room remains interactive and error-free after app-switch events.
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("Which shared memory still makes you laugh out loud?")).toBeVisible();

    const agoraTokenErrors = consoleErrors.filter((m) => m.includes("[CONVEX A(agora:token)]"));
    const unexpectedErrors = consoleErrors.filter((m) => !m.includes("[CONVEX A(agora:token)]"));
    expect(agoraTokenErrors.length).toBeGreaterThanOrEqual(2);
    expect(unexpectedErrors, `Unexpected console.error messages: ${unexpectedErrors.join("\n")}`).toEqual([]);
    expect(pageErrors, `Unexpected pageerror messages: ${pageErrors.join("\n")}`).toEqual([]);
  });
});
