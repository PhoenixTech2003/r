import { expect, test } from "@playwright/test";
import { attachMockBackend, createDefaultMockState, createMockRoom } from "./helpers/mockBackend";

test.use({ serviceWorkers: "block", viewport: { width: 1440, height: 900 } });

test("Home switches navigation and preserves the invite through desktop game setup", async ({ page }) => {
  await attachMockBackend(page, createDefaultMockState());
  await page.goto("/home");
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  const history = nav.getByRole("link", { name: "History" });
  const invite = page.getByRole("link", { name: "Invite Sam to a game" });

  await expect(nav).toHaveCSS("position", "sticky");
  await expect(history).toBeVisible();
  await expect(invite).toBeVisible();
  const sidebar = await nav.boundingBox();
  const main = await page.getByRole("main").boundingBox();
  expect(sidebar!.x).toBeGreaterThan(0);
  expect(sidebar!.y).toBeGreaterThan(0);
  expect(sidebar!.x + sidebar!.width).toBeLessThanOrEqual(main!.x);
  expect(sidebar!.height).toBeGreaterThan(sidebar!.width);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(nav).toHaveCSS("position", "fixed");
  await expect(history).toBeHidden();
  await expect(invite).toBeHidden();
  await expect(nav.getByRole("link", { name: "Start a game" })).toBeVisible();

  await page.setViewportSize({ width: 1024, height: 720 });
  await invite.click();
  await page.getByRole("link", { name: /Relationship cards/ }).click();
  const fun = page.getByRole("button", { name: /Fun & Random/ });
  const memories = page.getByRole("button", { name: /Our Memories/ });
  await expect(fun).toBeVisible();
  expect((await fun.boundingBox())?.y).toBe((await memories.boundingBox())?.y);
  await fun.click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Choose who to invite" }).click();
  await expect(page.getByRole("checkbox", { name: /Sam/ })).toBeChecked();
});

test("docked chat keeps the deck usable and preserves a draft on resize", async ({ page }) => {
  await attachMockBackend(page, createDefaultMockState({ room: createMockRoom("live") }));
  await page.goto("/room/room_live_1");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await page.getByRole("button", { name: "Open chat" }).click();
  const chat = page.getByRole("dialog", { name: "Room chat" });
  const input = chat.getByLabel("Message", { exact: true });
  await expect(chat).toHaveAttribute("aria-modal", "false");
  await input.fill("Still writing");
  await input.press("ArrowRight");
  await expect(page.getByText("1 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.getByText("2 of 3")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(chat).toHaveAttribute("aria-modal", "true");
  await expect(input).toHaveValue("Still writing");
  await page.keyboard.press("Escape");
  await expect(chat).toBeHidden();
});
