import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  timeout: 30_000,
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    serviceWorkers: "allow",
  },
  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "webkit-ios",
      use: {
        ...devices["iPhone 15 Pro"],
        browserName: "webkit",
      },
    },
  ],
  webServer: {
    command: `NEXT_PUBLIC_CONVEX_URL=https://e2e-mock.convex.cloud NEXT_PUBLIC_CONVEX_SITE_URL=https://e2e-mock.convex.site NEXT_PUBLIC_VAPID_PUBLIC_KEY=BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U pnpm exec next start -H 127.0.0.1 -p ${PORT}`,
    url: `${BASE_URL}/welcome`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
