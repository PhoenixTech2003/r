import { expect, test, type Page } from "@playwright/test";
import { pieceCell, tableRect } from "@r/shared/src/puzzle";
import { attachMockBackend, createDefaultMockState, type MockState } from "./helpers/mockBackend";

test.use({ serviceWorkers: "block", reducedMotion: "reduce" });

async function choosePhoto(page: Page, file: string) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /Choose a photo|Change photo/ }).click();
  await (await chooser).setFiles(file);
}

// Use the fixture's positions to grab each piece by its centre. All joins are
// made through the canvas, including after leaving and reloading the room.
async function movePiece(page: Page, state: MockState, piece: number) {
  const puzzle = state.puzzle!;
  const group = puzzle.groups.find((g) => g.pieces.includes(piece))!;
  if (group.pieces.length > 1) return;
  const board = page.locator("canvas");
  const box = (await board.boundingBox())!;
  const table = tableRect(puzzle);
  const scale = Math.min(box.width / table.width, box.height / table.height);
  const cell = pieceCell(puzzle, piece);
  const x = box.x + box.width / 2 + (cell.x + cell.width / 2 - table.x - table.width / 2) * scale;
  const y = box.y + box.height / 2 + (cell.y + cell.height / 2 - table.y - table.height / 2) * scale;
  await page.mouse.move(x + group.dx * scale, y + group.dy * scale);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => puzzle.groups.find((g) => g.pieces.includes(piece))?.z).toBeGreaterThan(group.z);
}

test("solo photo puzzle validates, previews, resumes, solves and removes its photo", async ({ page }) => {
  const state = createDefaultMockState();
  await attachMockBackend(page, state);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/new-game");
  await page.getByRole("link", { name: /Jigsaw puzzle/ }).click();
  await expect(button("Start puzzle")).toBeDisabled();
  await choosePhoto(page, "public/icons/icon-192.png");
  await expect(page.getByRole("alertdialog")).toContainText("too small");
  await button("OK").click();
  await choosePhoto(page, "public/icons/icon-512.png");
  await expect(button("25")).toHaveAttribute("aria-pressed", "true");
  await button("12").click();
  await button("Start puzzle").click();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(button("Open chat")).toHaveCount(0);
  await button("Zoom in").click();
  await button("View photo").click();
  await expect(page.getByAltText("The finished picture")).toBeVisible();
  await button("Back to puzzle").click();
  await button("Show the whole table").click();
  await movePiece(page, state, 0);
  await movePiece(page, state, 1);
  await expect(page.getByText("9% of 12 pieces")).toBeVisible();
  await button("Back to home").click();
  await page.getByRole("link", { name: /Continue/ }).click();
  await expect(page.locator("canvas")).toBeVisible();
  await page.reload();
  await expect(page.getByText("9% of 12 pieces")).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  for (let i = 2; i < 12; i++) await movePiece(page, state, i);
  await expect(page.getByRole("heading", { name: "Every piece in place" })).toBeVisible();
  await expect(page.getByAltText("The finished puzzle")).toBeVisible();
  await button("Delete it now").click();
  await button("Delete").click();
  await expect(page.getByAltText("The finished puzzle")).toHaveCount(0);
  await button("Back to home").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("link", { name: /Continue/ })).toHaveCount(0);
});

test("friends can enter a puzzle and play even if the call fails", async ({ page }) => {
  const state = createDefaultMockState();
  await attachMockBackend(page, state);
  await page.goto("/new-game?invite=profile_sam");
  await page.getByRole("link", { name: /Jigsaw puzzle/ }).click();
  await choosePhoto(page, "public/icons/icon-512.png");
  await page.getByRole("button", { name: "Choose who to invite" }).click();
  await expect(page.getByRole("checkbox", { name: /Sam/ })).toBeChecked();
  await page.getByRole("button", { name: "Invite 1 and open the room" }).click();
  await expect(page.getByText("Jigsaw puzzle, 25 pieces")).toBeVisible();
  await page.getByRole("button", { name: "Start puzzle" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Try again" })).toContainText("Couldn’t connect to the call.");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: "View photo" })).toBeInViewport();
  await page.getByRole("button", { name: "Leave game" }).click();
  await page.getByRole("button", { name: "End puzzle for good" }).click();
  await expect(page.getByRole("heading", { name: "Puzzle ended" })).toBeVisible();
  await expect(page.getByText("Questions", { exact: true })).toHaveCount(0);
});
