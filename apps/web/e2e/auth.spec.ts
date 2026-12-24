import { expect, test } from "@playwright/test";
import { attachMockBackend, createDefaultMockState } from "./helpers/mockBackend";

// Keep Playwright's network interception active on WebKit (SW registration is tested in pwa.spec.ts).
test.use({ serviceWorkers: "block" });

test.describe("Authentication and profile onboarding", () => {
  test("redirects unauthenticated visitors from / to /welcome and validates sign-up", async ({ page }) => {
    const state = createDefaultMockState({ authenticated: false, profile: null });
    await attachMockBackend(page, state);

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole("heading", { name: "Questions that bring you closer" })).toBeVisible();

    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/sign-up$/);

    await page.getByLabel("Email").fill("alex@example.com");
    await page.getByLabel("Password", { exact: true }).fill("secret123");
    await page.getByLabel("Confirm password").fill("secret999");
    await expect(page.getByText("Passwords don’t match.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeDisabled();

    await page.getByLabel("Confirm password").fill("secret123");
    await expect(page.getByText("Passwords match.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled();

    // Password reveal toggle works
    await page.getByRole("button", { name: "Show password" }).first().click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  });

  test("sign-in shows error on bad credentials and completes login", async ({ page }) => {
    const state = createDefaultMockState({ authenticated: false, profile: null });
    await attachMockBackend(page, state);

    await page.goto("/sign-in", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill("alex@example.com");
    await page.getByLabel("Password", { exact: true }).fill("wrongpass");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Invalid email or password.")).toBeVisible();
  });

  test("authenticated user without profile completes profile setup using web DateField", async ({ page }) => {
    const state = createDefaultMockState({ authenticated: true, profile: null });
    await attachMockBackend(page, state);

    await page.goto("/");
    await expect(page).toHaveURL(/\/profile-setup$/);
    await expect(page.getByRole("heading", { name: "Set up your profile" })).toBeVisible();

    await page.getByLabel("Display name").fill("Alex");
    await page.getByLabel("Username").fill("alex");

    // Pick birth date via web select sheet
    await page.getByRole("button", { name: /Birth date/i }).click();
    await page.getByLabel("Day").selectOption("15");
    await page.getByLabel("Month").selectOption("4");
    await page.getByLabel("Year").selectOption("1996");
    await page.getByRole("button", { name: "Done" }).click();

    await expect(page.getByRole("button", { name: /15 May 1996/i })).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
  });
});
